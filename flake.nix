{
  description = "EAN Scanner – dev env";

  # ─────────── inputs ───────────
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";

    # source-built Rust toolchains
    fenix = {
      url = "github:nix-community/fenix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  # ─────────── outputs ───────────
  outputs =
    {
      nixpkgs,
      flake-utils,
      fenix,
      ...
    }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs { inherit system; };

        # Build the toolchain declared in ./rust-toolchain.toml
        toolchain = fenix.packages.${system}.fromToolchainFile {
          file = ./rust-toolchain.toml;
          # Use fakeSha256 when changing toolchain channel to find correct hash
          sha256 = "sha256-VYaaz/Iz3wita53RiO4c00Orb/D5BQ9w66sjGd+QT+k=";
        };
      in
      {
        # ─────────── nix run targets ───────────
        apps = {};

        # ─────────── dev shell ───────────
        devShells.default = pkgs.mkShellNoCC {
          name = "ean-scanner";

          packages = with pkgs; [
            # Rust toolchain (nightly + wasm32-wasip3) provided by Fenix
            toolchain
            pkg-config

            # WASM tooling
            wasmtime       # WASM runtime (host, ≥ 37 for p3)
            cargo-component # build WASM components from Rust
            wasm-pack
            binaryen       # provides wasm-opt; bypasses wasm-pack's broken-on-NixOS bundled binary

            # Playwright browsers (Chromium / Firefox / WebKit) bundled by nixpkgs
            # so e2e tests don't need to fetch unmanaged binaries that won't link on NixOS.
            playwright-driver.browsers

            # Nix LSP / tools
            nil
            nixd
          ];

          # Add your environment variable here
          env = {
            # Logging level
            RUST_LOG = "info";

            # Point Playwright at the nix-managed browser bundle and tell it to skip
            # the "fetch a new build" step. The platform override silences nixpkgs'
            # ubuntu-special webkit lookup (nixpkgs ships the generic build).
            PLAYWRIGHT_BROWSERS_PATH = "${pkgs.playwright-driver.browsers}";
            PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
            PLAYWRIGHT_HOST_PLATFORM_OVERRIDE = "ubuntu24.04-x64";
          };

          shellHook = ''
            echo
            echo "====================="
            echo "EAN Scanner – dev env"
            echo "====================="

            echo
            echo "Tools:"
            ${toolchain}/bin/rustc --version
            wasmtime --version
            wasm-tools --version
            cargo-component --version
            nix --version
          '';
        };

        # ─────────── nix formatter ───────────
        formatter = pkgs.alejandra;
      }
    );
}
