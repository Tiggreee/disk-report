# disk-report

Shows what is taking space in a folder before you delete anything:

- folders that a tool can rebuild (`node_modules`, `.next`, `__pycache__`, and `target`, `dist`, `build` when they sit next to their project file)
- identical files, compared by size first and then SHA-256

It is read-only on purpose: it never deletes or moves a file, and it does not follow links.

## Run

Needs Node 22.18 or newer. No runtime dependencies.

```bash
npm install
npm start -- "C:/path/to/folder"
npm test
```
