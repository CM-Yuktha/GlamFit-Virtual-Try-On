import concurrently from "concurrently";

const {
  commands: [web, makeup],
  result,
} = concurrently(
  [
    { name: "WEB", command: "npm:dev:web -- {@}", prefixColor: "cyan" },
    {
      name: "ML",
      command: "npm:dev:ml -- --if-needed",
      prefixColor: "magenta",
    },
  ],
  {
    additionalArguments: process.argv.slice(2),
    successCondition: "command-WEB",
  },
);

// Keep the site usable with a separately hosted service or missing Python setup.
web.close.subscribe(() => makeup.kill());
await result.catch(() => {
  process.exitCode = 1;
});
