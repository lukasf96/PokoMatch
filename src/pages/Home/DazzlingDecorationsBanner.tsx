import CatchingPokemonOutlinedIcon from "@mui/icons-material/CatchingPokemonOutlined";
import { Box, Button, Container, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Link as RouterLink } from "react-router-dom";
import { appRoutes } from "../../router/routes";

// Sampled from the Dazzling Decorations logo.
const PINK = "#f768a6";
const PINK_SOFT = "#f0a0c0";
const YELLOW = "#fdeea8";

export function DazzlingDecorationsBanner() {
  return (
    <Box
      component="aside"
      aria-label="Dazzling Decorations expansion support"
      sx={(theme) => {
        const isDark = theme.palette.mode === "dark";
        return {
          width: "100%",
          borderBottom: 1,
          borderColor: "divider",
          backgroundImage: isDark
            ? `linear-gradient(
                105deg,
                ${alpha(PINK, 0.22)} 0%,
                ${alpha(PINK_SOFT, 0.12)} 55%,
                ${alpha(YELLOW, 0.12)} 100%
              )`
            : `linear-gradient(
                105deg,
                ${alpha(PINK_SOFT, 0.3)} 0%,
                ${alpha(YELLOW, 0.4)} 55%,
                ${alpha(PINK, 0.14)} 100%
              )`,
          backgroundColor: isDark
            ? alpha(theme.palette.background.paper, 0.65)
            : alpha("#ffffff", 0.55),
        };
      }}
    >
      <Container maxWidth="lg" sx={{ py: { xs: 1.5, sm: 1.75 } }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={{ xs: 1.25, sm: 2.5 }}
          sx={{
            alignItems: { xs: "stretch", sm: "center" },
            justifyContent: "space-between",
          }}
        >
          <Stack
            direction="row"
            spacing={{ xs: 1.5, sm: 2 }}
            sx={{ alignItems: "center", minWidth: 0 }}
          >
            <Box
              component="img"
              src="/images/dazzling-decorations-logo.webp"
              alt="Dazzling Decorations"
              sx={{
                height: { xs: 44, sm: 56, md: 64 },
                width: "auto",
                maxWidth: { xs: "46%", sm: 220, md: 260 },
                objectFit: "contain",
                flexShrink: 0,
                display: "block",
                filter: (theme) =>
                  theme.palette.mode === "dark"
                    ? "drop-shadow(0 1px 2px rgba(0,0,0,0.45))"
                    : "drop-shadow(0 1px 1px rgba(15,23,42,0.12))",
              }}
            />
            <Stack spacing={0.25} sx={{ minWidth: 0 }}>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 700,
                  letterSpacing: "-0.01em",
                  lineHeight: 1.25,
                }}
              >
                Dazzling Decorations - Expansion
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: "text.secondary",
                  lineHeight: 1.35,
                  maxWidth: 420,
                }}
              >
                PokoMatch has been updated for the Dazzling Decorations
                expansion. (Re-)Plan your habitats with all the new Pokémon!
              </Typography>
            </Stack>
          </Stack>

          <Button
            component={RouterLink}
            to={{ pathname: appRoutes.pokedex, hash: "dazzling" }}
            variant="outlined"
            size="small"
            startIcon={<CatchingPokemonOutlinedIcon />}
            sx={(theme) => {
              const isDark = theme.palette.mode === "dark";
              return {
                flexShrink: 0,
                alignSelf: { xs: "stretch", sm: "center" },
                borderColor: alpha(PINK, isDark ? 0.6 : 0.5),
                color: isDark ? PINK_SOFT : "#c2306f",
                bgcolor: alpha(PINK, isDark ? 0.14 : 0.1),
                "&:hover": {
                  borderColor: PINK,
                  bgcolor: alpha(PINK, isDark ? 0.24 : 0.18),
                },
              };
            }}
          >
            Open Dazzling Pokédex
          </Button>
        </Stack>
      </Container>
    </Box>
  );
}
