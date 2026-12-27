// Подменяет Telegram Bot API. Заявка с текстом [fail] в комментарии получает ошибку 500.
import http from 'node:http';

/** @type {string[]} */
const messages = [];

http
  .createServer((req, res) => {
    let body = '';
    req.on('data', (/** @type {Buffer} */ chunk) => (body += chunk.toString()));
    req.on('end', () => {
      res.setHeader('content-type', 'application/json');
      if (req.method === 'GET') {
        res.end(JSON.stringify(messages));
        return;
      }
      if (body.includes('[fail]')) {
        res.writeHead(500).end('{"ok":false}');
        return;
      }
      messages.push(String(JSON.parse(body).text));
      setTimeout(() => res.end('{"ok":true}'), 150);
    });
  })
  .listen(4501);
