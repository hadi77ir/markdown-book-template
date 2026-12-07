# {{BOOK TITLE}}: {{BOOK SUBTITLE}}

{{ONE-PARAGRAPH DESCRIPTION OF THE BOOK}}

## Browsing it
This book is generated from Markdown source in this repository, which uses some specific Markdown extensions that have been documented under [`_publishing/syntax.md`](./_publishing/syntax.md).
- **Web**: <https://{{GITHUB_USERNAME}}.github.io/{{REPO_NAME}}/> *(deployed automatically from `master`)*
- **PDF** and **ePub**: attached to [GitHub Releases](https://github.com/{{GITHUB_USERNAME}}/{{REPO_NAME}}/releases) *(built automatically on `v*` tags)*
- **Markdown**: the canonical source lives in this repository under `src/`

## Generating from Source
All build tooling lives in `_publishing/` (see [`_publishing/README.md`](./_publishing/README.md)):
```shell
git clone https://github.com/{{GITHUB_USERNAME}}/{{REPO_NAME}}
cd {{REPO_NAME}}/_publishing
./build.sh pdf      # PDF via ironpress  -> dist/book.pdf
./build-epub.sh     # ePub via Node (no Pandoc) -> dist/book.epub
./build-web.sh      # Website via VitePress -> dist/web/
```

## Contributing
We require contributions to be done under our specified instructions and rules specified under [CONTRIBUTING](./CONTRIBUTING.md).

## License
{{LICENSE NAME}}
Copyright (C) {{YEAR}} {{AUTHOR FULL NAME}}. All rights reserved.

## Citation
```bibtex
@book{{{YEAR}{{FIRSTLETTEROFLASTNAME}{KEYWORD},
  author = {{{LASTNAME}, {FIRSTNAME}}},
  title  = {{{BOOK TITLE}: {BOOK SUBTITLE}}},
  year   = {{{YEAR}}},
  url    = {https://{{GITHUB_USERNAME}}.github.io/{{REPO_NAME}}/}
}
```