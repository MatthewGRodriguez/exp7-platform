// File ESM entry avoids Node24 --eval exposing a CommonJS global to unchanged UMD engines.
await import(process.argv[2]);await new Promise(r=>setTimeout(r,25));process.exit(process.exitCode||0);
