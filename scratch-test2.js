async function test() {
  console.log("Testing Frankfurter dev...");
  try {
    const fx1 = await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,GBP,EUR').then(r => r.json());
    console.log("Frankfurter dev:", fx1);
  } catch(e) { console.log(e); }

  console.log("Testing exchangerate-api...");
  try {
    const fx2 = await fetch('https://open.er-api.com/v6/latest/USD').then(r => r.json());
    console.log("exchangerate:", Object.keys(fx2.rates || {}).slice(0,5), "TRY:", fx2.rates?.TRY);
  } catch(e) { console.log(e); }
}
test();
