import {
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import sharp from "sharp";
import {
  APP_ROOT,
  DEFAULT_POKEAPI_CONCURRENCY,
  DEFAULT_POKEAPI_GAP_MS,
  createRequestStartGate,
  fetchPokemonSpriteRepoStemByApiName,
  fetchWithRetry,
  mapWithConcurrency,
  readNumberEnv,
  readPositiveIntegerEnv,
  toPokemonApiName,
  writeTerminalProgressLine,
} from "./utility/script-utils";

const tempDir = path.join(os.tmpdir(), "pokopia-pokeapi-sprites");
const spritesRepoDir = path.join(tempDir, "sprites");
const outputSpritesDir = path.join(APP_ROOT, "public", "sprites", "pokemon");
const pokedexPath = path.join(APP_ROOT, "src", "assets", "pokedex.json");

const NORMALIZED_SPRITE_SIZE = 128;
/** Strict upper bound: every output must be smaller than this (10 KiB). */
const MAX_WEBP_FILE_BYTES = 10 * 1024;
const SPRITE_OUTPUT_EXT = ".webp";
const RAW_SPRITES_BASE_URL =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master";
const SOURCE_SPRITE_VARIANTS = [
  {
    variantDir: path.join(spritesRepoDir, "sprites", "pokemon", "other", "home"),
    remoteSubPath: "sprites/pokemon/other/home",
  },
  {
    variantDir: path.join(
      spritesRepoDir,
      "sprites",
      "pokemon",
      "other",
      "official-artwork",
    ),
    remoteSubPath: "sprites/pokemon/other/official-artwork",
  },
  {
    variantDir: path.join(spritesRepoDir, "sprites", "pokemon"),
    remoteSubPath: "sprites/pokemon",
  },
] as const;

interface PokedexPokemonRef {
  id: string;
  name: string;
}

interface PokedexJson {
  standard: PokedexPokemonRef[];
  event: PokedexPokemonRef[];
  basin: PokedexPokemonRef[];
  dazzling: PokedexPokemonRef[];
}

async function ensureSpritesRepo(): Promise<void> {
  await rm(tempDir, { recursive: true, force: true });
  await mkdir(tempDir, { recursive: true });
  console.error(`Cleaned local sprite temp directory at ${tempDir}.`);
}

async function resolveSourceSpritePath(spriteRepoStem: string): Promise<{
  fullPath: string;
  variantDir: string;
}> {
  const fileName = `${spriteRepoStem}.png`;

  for (const variant of SOURCE_SPRITE_VARIANTS) {
    const fullPath = path.join(variant.variantDir, fileName);
    await mkdir(path.dirname(fullPath), { recursive: true });
    const spriteUrl = `${RAW_SPRITES_BASE_URL}/${variant.remoteSubPath}/${fileName}`;
    const response = await fetchWithRetry(spriteUrl, { retries: 2 });
    if (response.ok) {
      const arrayBuffer = await response.arrayBuffer();
      await writeFile(fullPath, Buffer.from(arrayBuffer));
      return { fullPath, variantDir: variant.variantDir };
    }
    if (response.status !== 404) {
      throw new Error(
        `Failed to fetch ${spriteUrl}: HTTP ${String(response.status)}.`,
      );
    }
  }

  throw new Error(
    `No sprite file ${fileName} in remote variants: ${SOURCE_SPRITE_VARIANTS.map((variant) => variant.remoteSubPath).join(", ")}`,
  );
}

function isLegacyPixelSpriteDir(variantDir: string): boolean {
  return variantDir === path.join(spritesRepoDir, "sprites", "pokemon");
}

async function writeWebpUnderByteBudget(params: {
  sourcePath: string;
  variantDir: string;
  targetPath: string;
}): Promise<void> {
  const { sourcePath, variantDir, targetPath } = params;
  const resizeKernel = isLegacyPixelSpriteDir(variantDir)
    ? sharp.kernel.nearest
    : sharp.kernel.lanczos3;

  const minDimension = 64;
  let dimension = NORMALIZED_SPRITE_SIZE;

  while (dimension >= minDimension) {
    const resizedPng = await sharp(sourcePath)
      .trim()
      .resize({
        width: dimension,
        height: dimension,
        fit: "contain",
        kernel: resizeKernel,
        withoutEnlargement: false,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png({ compressionLevel: 9 })
      .toBuffer();

    for (let quality = 82; quality >= 18; quality -= 4) {
      const webpBuf = await sharp(resizedPng)
        .webp({
          quality,
          alphaQuality: Math.min(quality + 12, 100),
          effort: 5,
        })
        .toBuffer();

      if (webpBuf.length < MAX_WEBP_FILE_BYTES) {
        await writeFile(targetPath, webpBuf);
        return;
      }
    }

    dimension -= 16;
  }

  throw new Error(
    `Could not encode ${path.basename(targetPath)} under ${String(MAX_WEBP_FILE_BYTES)} bytes.`,
  );
}

async function assertAllOutputsUnderBudget(): Promise<void> {
  const names = await readdir(outputSpritesDir);
  const webpNames = names.filter((n) => n.endsWith(SPRITE_OUTPUT_EXT));
  for (const name of webpNames) {
    const { size } = await stat(path.join(outputSpritesDir, name));
    if (size >= MAX_WEBP_FILE_BYTES) {
      throw new Error(
        `${name} is ${String(size)} bytes (max allowed ${String(MAX_WEBP_FILE_BYTES - 1)}).`,
      );
    }
  }
}

function parseOnlyIdsCli(argv: string[]): Set<string> | undefined {
  const idx = argv.findIndex((a) => a === "--only");
  if (idx < 0) return undefined;
  const raw = argv[idx + 1];
  if (!raw) {
    throw new Error("Expected comma-separated ids after --only.");
  }
  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.length === 0) {
    throw new Error("Expected comma-separated ids after --only.");
  }
  return new Set(ids);
}

async function main(): Promise<void> {
  const onlyIds = parseOnlyIdsCli(process.argv.slice(2));
  console.error(`Reading Pokédex: ${pokedexPath}`);
  await ensureSpritesRepo();
  const pokedexJson = JSON.parse(
    await readFile(pokedexPath, "utf8"),
  ) as PokedexJson;
  const allPokemon = [
    ...pokedexJson.standard,
    ...pokedexJson.event,
    ...pokedexJson.basin,
    ...pokedexJson.dazzling,
  ];
  const pokemonToProcess = onlyIds
    ? allPokemon.filter((p) => onlyIds.has(p.id))
    : allPokemon;
  if (onlyIds) {
    const missing = [...onlyIds].filter(
      (id) => !pokemonToProcess.some((p) => p.id === id),
    );
    if (missing.length > 0) {
      throw new Error(`Unknown Pokédex ids for --only: ${missing.join(", ")}`);
    }
    console.error(
      `Selective refresh (--only): ${pokemonToProcess.map((p) => p.id).join(", ")}.`,
    );
  }
  console.error(`Entries to process: ${String(pokemonToProcess.length)}.`);

  const pokeApiConcurrency = readPositiveIntegerEnv(
    "POKEAPI_CONCURRENCY",
    DEFAULT_POKEAPI_CONCURRENCY,
  );
  const spriteConcurrency = readPositiveIntegerEnv("SPRITE_CONCURRENCY", 8);
  const beforePokeApiRequest = createRequestStartGate(
    readNumberEnv("POKEAPI_GAP_MS") ?? DEFAULT_POKEAPI_GAP_MS,
  );
  console.error("Resolving sprite metadata via PokéAPI…");
  let resolvedCount = 0;
  const resolvedSpriteStems = await mapWithConcurrency(
    pokemonToProcess,
    pokeApiConcurrency,
    async (pokemon): Promise<string> => {
      const progress = ++resolvedCount;
      writeTerminalProgressLine(
        process.stderr,
        `[sprite metadata ${String(progress)}/${String(pokemonToProcess.length)}] ${pokemon.name}…`,
      );
      const pokemonApiName = toPokemonApiName(pokemon.name);
      const stem = await fetchPokemonSpriteRepoStemByApiName(pokemonApiName, {
        beforeRequest: beforePokeApiRequest,
      });
      if (stem === null) {
        throw new Error(
          `No PokéAPI sprite stem found for "${pokemon.name}" (${pokemonApiName}).`,
        );
      }
      return stem;
    },
  );
  process.stderr.write("\n");

  console.error(`Encoding WebP to ${outputSpritesDir}…`);
  if (!onlyIds) {
    await rm(outputSpritesDir, { recursive: true, force: true });
  }
  await mkdir(outputSpritesDir, { recursive: true });
  let encodedCount = 0;
  await mapWithConcurrency(
    pokemonToProcess,
    spriteConcurrency,
    async (pokemon, index): Promise<void> => {
      const progress = ++encodedCount;
      writeTerminalProgressLine(
        process.stderr,
        `[webp ${String(progress)}/${String(pokemonToProcess.length)}] ${pokemon.name}…`,
      );
      const spriteRepoStem = resolvedSpriteStems[index]!;
      const { fullPath: sourcePath, variantDir } =
        await resolveSourceSpritePath(spriteRepoStem);
      const targetPath = path.join(
        outputSpritesDir,
        `${pokemon.id}${SPRITE_OUTPUT_EXT}`,
      );
      await writeWebpUnderByteBudget({ sourcePath, variantDir, targetPath });
    },
  );
  process.stderr.write("\n");

  await assertAllOutputsUnderBudget();
  console.log(
    `Vendored ${String(pokemonToProcess.length)} WebP sprite files (< ${String(MAX_WEBP_FILE_BYTES)} B each) to ${outputSpritesDir}.`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
