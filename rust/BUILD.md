# Tiger AI (Rust → WebAssembly)

`tiger_ai.rs` decides the tiger's next tile, including the panic leap over a barricade.
The game embeds `tiger_ai.wasm` inside `index.html`; if WebAssembly fails, the JavaScript version runs instead.

Rebuild:

    rustup target add wasm32-unknown-unknown
    rustc --edition 2021 --target wasm32-unknown-unknown -C opt-level=s -C panic=abort -C strip=symbols -C lto --crate-type cdylib tiger_ai.rs -o tiger_ai.wasm

Then re-embed the .wasm (base64) in index.html.
