'use strict';

var path = require('path');
var examples = require('../../../test/support/examples');

// The tests install nothing: a stand-in with the part of Express the example uses, on the `http` of Node.js.
var EXPRESS = [
  "var http = require('http');",
  "module.exports = function () {",
  "  var routes = [];",
  "  return {",
  "    use: function () {},",
  "    get: function (path, handler) { routes.push({ parts: path.split('/'), handler: handler }); },",
  "    listen: function (port, ready) {",
  "      return http.createServer(function (request, response) {",
  "        var url = new URL(request.url, 'http://localhost');",
  "        var parts = url.pathname.split('/');",
  "        routes.forEach(function (route) {",
  "          var params = {};",
  "          if (route.parts.length === parts.length && route.parts.every(function (part, i) {",
  "            if (part.charAt(0) === ':') { params[part.slice(1)] = parts[i]; return true; }",
  "            return part === parts[i];",
  "          })) {",
  "            request.params = params;",
  "            request.query = Object.fromEntries(url.searchParams);",
  "            response.send = function (text) { response.end(text); };",
  "            response.json = function (value) { response.end(JSON.stringify(value)); };",
  "            route.handler(request, response);",
  "          }",
  "        });",
  "      }).listen(port, ready);",
  "    }",
  "  };",
  "};",
  "module.exports.json = function () { return function () {}; };"
].join('\n');

examples(path.join(__dirname, '..', 'examples'), { express: { modules: { express: EXPRESS } } });
