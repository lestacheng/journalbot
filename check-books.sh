wget -q -O /tmp/books.html http://127.0.0.1:8810/books/
wc -c /tmp/books.html
grep -c pageChrome /tmp/books.html || true
grep -c "<header>" /tmp/books.html || true
grep -c "new-invoice" /tmp/books.html || true
