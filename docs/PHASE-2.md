# Phase II: current version 0.2.1
Apply these to your own package.json and lockfile (PowerShell):

    npm.cmd version 0.2.1 --no-git-tag-version
    npm.cmd pkg set dependencies.katex=0.18.10 'overrides.katex=$katex'
    npm.cmd install
    npm.cmd ls katex      # every entry should be 0.18.10
    npm.cmd test; npm.cmd run typecheck; npm.cmd run build; npm.cmd audit

KaTeX 0.18 prefixes internal CSS classes, so renderer and stylesheet must be the same version.
rehype-katex declares ^0.16, so check the table-and-equation demo visually. 0.18.11 is deprecated; do not use it.
If it renders wrongly, restore package.json and package-lock.json with git and run npm.cmd ci.
