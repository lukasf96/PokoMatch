import { Box, Container, Grid, Paper, Stack, Typography } from "@mui/material";
import { useMemo } from "react";
import { DeferredMount } from "../../components/DeferredMount";
import { allItems } from "../../services/items";
import {
  allPokemon,
  isBasinDexPokemon,
  isDazzlingDexPokemon,
} from "../../services/pokemon";
import type { DexKind, Habitat, Pokemon } from "../../types/types";
import { favoriteKey } from "../../utils/favorites";
import { DistributionSection } from "./components/DistributionSection";
import { IdealHabitats } from "./components/IdealHabitats";
import { ItemsCatalogSection } from "./components/ItemsCatalogSection";

function getDexSortValue(dexNumber: string): number {
  const matchedNumber = dexNumber.match(/\d+/);
  return matchedNumber ? Number(matchedNumber[0]) : Number.MAX_SAFE_INTEGER;
}

const DEX_KIND_SORT_ORDER: Record<DexKind, number> = {
  standard: 0,
  event: 1,
  basin: 2,
  dazzling: 3,
};

function sortByDexOrder(a: Pokemon, b: Pokemon): number {
  const kindDiff =
    DEX_KIND_SORT_ORDER[a.dexKind] - DEX_KIND_SORT_ORDER[b.dexKind];
  if (kindDiff !== 0) return kindDiff;

  const dexDiff = getDexSortValue(a.dexNumber) - getDexSortValue(b.dexNumber);
  if (dexDiff !== 0) return dexDiff;
  return a.name.localeCompare(b.name);
}

function StatCard({
  label,
  value,
  subvalue,
}: {
  label: string;
  value: string;
  subvalue?: string;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        borderRadius: 2,
        height: "100%",
      }}
    >
      <Stack spacing={0.5}>
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
          }}
        >
          {label}
        </Typography>
        <Typography
          component="p"
          variant="h5"
          sx={{ fontWeight: 900, lineHeight: 1.1 }}
        >
          {value}
        </Typography>
        {subvalue ? (
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
            }}
          >
            {subvalue}
          </Typography>
        ) : null}
      </Stack>
    </Paper>
  );
}

export default function InsightsPage() {
  const habitats = useMemo(() => {
    const habitatMap = allPokemon.reduce<Record<string, Pokemon[]>>(
      (acc, pokemon) => {
        (acc[pokemon.idealHabitat] ??= []).push(pokemon);
        return acc;
      },
      {},
    );
    return Object.entries(habitatMap).sort((a, b) => a[0].localeCompare(b[0]));
  }, []);

  const favorites = useMemo(() => {
    const favoriteMap = new Map<
      string,
      { label: string; members: Pokemon[] }
    >();
    for (const pokemon of allPokemon) {
      for (const favorite of pokemon.favorites) {
        const key = favoriteKey(favorite);
        const bucket = favoriteMap.get(key);
        if (bucket) bucket.members.push(pokemon);
        else favoriteMap.set(key, { label: favorite, members: [pokemon] });
      }
    }
    return [...favoriteMap.values()]
      .sort((a, b) => b.members.length - a.members.length)
      .map(
        ({ label, members }) =>
          [label, members.slice().sort(sortByDexOrder)] as const,
      );
  }, []);

  const flavors = useMemo(() => {
    const flavorMap = new Map<string, { label: string; members: Pokemon[] }>();
    for (const pokemon of allPokemon) {
      if (!pokemon.favoriteFlavor) continue;
      const key = favoriteKey(pokemon.favoriteFlavor);
      const bucket = flavorMap.get(key);
      if (bucket) bucket.members.push(pokemon);
      else
        flavorMap.set(key, {
          label: pokemon.favoriteFlavor,
          members: [pokemon],
        });
    }
    return [...flavorMap.values()]
      .sort((a, b) => b.members.length - a.members.length)
      .map(
        ({ label, members }) =>
          [label, members.slice().sort(sortByDexOrder)] as const,
      );
  }, []);

  const dexKindCounts = useMemo(() => {
    const standardCount = allPokemon.reduce(
      (count, pokemon) => count + (pokemon.dexKind === "standard" ? 1 : 0),
      0,
    );
    const eventCount = allPokemon.reduce(
      (count, pokemon) => count + (pokemon.dexKind === "event" ? 1 : 0),
      0,
    );
    const basinCount = allPokemon.reduce(
      (count, pokemon) => count + (isBasinDexPokemon(pokemon) ? 1 : 0),
      0,
    );
    const dazzlingCount = allPokemon.reduce(
      (count, pokemon) => count + (isDazzlingDexPokemon(pokemon) ? 1 : 0),
      0,
    );
    return { standardCount, eventCount, basinCount, dazzlingCount };
  }, []);

  const uniqueFavoritesCount = useMemo(() => {
    const unique = new Set<string>();
    for (const pokemon of allPokemon) {
      for (const favorite of pokemon.favorites)
        unique.add(favoriteKey(favorite));
      // Treat "favoriteFlavor" as a taste/favorite too.
      if (pokemon.favoriteFlavor)
        unique.add(favoriteKey(pokemon.favoriteFlavor));
    }
    return unique.size;
  }, []);

  const uniqueSpecialtiesCount = useMemo(() => {
    const unique = new Set<string>();
    for (const pokemon of allPokemon) {
      for (const specialty of pokemon.specialties) unique.add(specialty);
    }
    return unique.size;
  }, []);

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Box sx={{ mb: 3 }}>
        <Typography
          component="h1"
          variant="h5"
          sx={{
            fontSize: { xs: "1.25rem", sm: "1.5rem" },
            fontWeight: 800,
            letterSpacing: "-0.02em",
            lineHeight: 1.15,
            textWrap: "balance",
            mb: 1,
          }}
        >
          Pokopia Insights
        </Typography>
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
          }}
        >
          A quick look at the dataset behind PokoMatch: habitats, favorites,
          items, and more.
        </Typography>

        <Grid container spacing={3} sx={{ mt: 2 }}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <StatCard
              label="Total Pokémon"
              value={`${allPokemon.length}`}
              subvalue={`Standard: ${dexKindCounts.standardCount} • Event: ${dexKindCounts.eventCount} • Basin: ${dexKindCounts.basinCount} • Dazzling: ${dexKindCounts.dazzlingCount}`}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <StatCard label="Total items" value={`${allItems.length}`} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <StatCard
              label="Unique favorites"
              value={`${uniqueFavoritesCount}`}
              subvalue="Favorites including flavors"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <StatCard
              label="Unique Specialties"
              value={`${uniqueSpecialtiesCount}`}
              subvalue="Distinct specialties"
            />
          </Grid>
        </Grid>
      </Box>
      <DeferredMount>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <IdealHabitats
              habitats={
                habitats as ReadonlyArray<readonly [Habitat, Pokemon[]]>
              }
            />
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <DistributionSection
              title="Favorites Distribution"
              items={favorites}
              totalPokemon={allPokemon.length}
              maxVisibleItems={10}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <DistributionSection
              title="Favorite Flavor Distribution"
              items={flavors}
              totalPokemon={allPokemon.length}
            />
          </Grid>

          <Grid size={{ xs: 12 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <ItemsCatalogSection items={allItems} />
            </Paper>
          </Grid>
        </Grid>
      </DeferredMount>
    </Container>
  );
}
