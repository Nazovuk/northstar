const title = "CELH Stock Is Soaring Pre-Market Today — What Is Driving The Surge?".toLowerCase();
let baseScore = 0;
if (title.includes("soaring") || title.includes("surging") || title.includes("rally") || title.includes("jump")) {
  baseScore = 2;
}
console.log(baseScore);
