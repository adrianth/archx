# Architecture Explorer

Interactive viewer for architectures described in a YAML file (see the DSL spec v1.0). React Flow draws the diagram and ELK computes the layout.

## Use

```sh
npm install
npm run dev        # development
npm run build      # production build: dist/index.html is one self-contained file
npm run preview    # serve the production build
npm test           # parser, validator and graph-projection tests
```

Open a YAML file (or drop it on the page, or click **Load sample YAML**). Click a component, container or connection for details; use the chevron on a container to collapse it; switch layouts from the toolbar.

**Export HTML** (production build only) downloads a single `.html` file with the architecture and current view baked in. It makes no network requests and opens offline in any browser.

## Scope

One YAML file at a time. Multi-file merging, conflict resolution and consolidated YAML export are not implemented yet.
