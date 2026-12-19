"use strict";

const crypto = require("node:crypto");
const readline = require("node:readline");

function readHidden(prompt) {
  return new Promise(function (resolve, reject) {
    const input = process.stdin;
    const output = process.stdout;
    output.write(prompt);
    if (!input.isTTY || typeof input.setRawMode !== "function") {
      const reader = readline.createInterface({ input, output, terminal: false });
      reader.question("", function (answer) {
        reader.close();
        resolve(answer);
      });
      return;
    }

    let answer = "";
    input.setRawMode(true);
    input.resume();
    function finish(error) {
      input.setRawMode(false);
      input.pause();
      input.removeListener("data", onData);
      output.write("\n");
      if (error) reject(error);
      else resolve(answer);
    }
    function onData(chunk) {
      const key = chunk.toString("utf8");
      if (key === "\u0003") {
        finish(new Error("Password entry cancelled."));
      } else if (key === "\r" || key === "\n") {
        finish();
      } else if (key === "\u007f" || key === "\b") {
        answer = answer.slice(0, -1);
      } else if (!/[\u0000-\u001f\u007f]/.test(key)) {
        answer += key;
      }
    }
    input.on("data", onData);
  });
}

async function main() {
  const password = await readHidden("Admin password (input hidden): ");
  if (password.length < 12 || password.length > 1024) {
    throw new Error("Password must contain 12 to 1024 characters.");
  }
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64);
  process.stdout.write("scrypt:" + salt.toString("base64url") + ":" + key.toString("base64url") + "\n");
}

main().catch(function (error) {
  process.stderr.write(error.message + "\n");
  process.exitCode = 1;
});
