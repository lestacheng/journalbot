const http = require("http");
http.get("http://127.0.0.1:8810/books/", (res) => {
  let d = "";
  res.on("data", (c) => { d += c; });
  res.on("end", () => {
    console.log("status", res.statusCode, "bytes", Buffer.byteLength(d));
    console.log("pageChrome", d.includes("pageChrome"));
    console.log("header", d.includes("<header>"));
    console.log("new-invoice", d.includes("new-invoice"));
  });
}).on("error", (e) => console.error(e.message));