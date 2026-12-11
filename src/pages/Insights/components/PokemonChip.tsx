import { Chip } from "@mui/material";
import {
  isBasinDexPokemon,
  isDazzlingDexPokemon,
  isEventDexPokemon,
} from "../../../services/pokemon";
import { getPokemonDisplayName } from "../../../services/pokemon-localization";
import { useStore } from "../../../store/store";
import type { Pokemon } from "../../../types/types";

interface PokemonChipProps {
  pokemon: Pokemon;
}

export function PokemonChip({ pokemon }: PokemonChipProps) {
  const isEvent = isEventDexPokemon(pokemon);
  const isBasin = isBasinDexPokemon(pokemon);
  const isDazzling = isDazzlingDexPokemon(pokemon);
  const nameLanguage = useStore((state) => state.nameLanguage);
  const pokemonDisplayName = getPokemonDisplayName(pokemon, nameLanguage);
  const marker = isEvent ? " ★" : isBasin ? " ◇" : isDazzling ? " ✦" : "";

  return (
    <Chip
      key={pokemon.id}
      label={`#${pokemon.dexNumber} ${pokemonDisplayName}${marker}`}
      size="small"
      sx={{
        height: 22,
        fontSize: 12,
        bgcolor: isEvent
          ? "secondary.light"
          : isBasin
            ? "info.light"
            : isDazzling
              ? "warning.light"
              : undefined,
        color: isEvent
          ? "secondary.dark"
          : isBasin
            ? "info.dark"
            : isDazzling
              ? "warning.dark"
              : undefined,
      }}
    />
  );
}
