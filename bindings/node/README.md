# node — core modules of Node.js

One header per module, namespace `node::<module>`: `<node/fs>`, `<node/path>`, `<node/os>`, `<node/events>`, `<node/process>`,
`<node/child_process>`,
`<node/querystring>`, `<node/url>`, `<node/util>`, `<node/buffer>`, `<node/stream>`, `<node/net>`, `<node/http>`, `<node/https>`, `<node/crypto>`, `<node/dns>`, `<node/readline>`, `<node/zlib>`,
`<node/timers>`, `<node/string_decoder>`, `<node/tty>`, `<node/dgram>`, `<node/tls>`, `<node/http2>`, `<node/worker_threads>`, `<node/cluster>`, `<node/vm>`. Modules are loaded with `require` at run time (D-031). Functions return `std::string`,
`js::array<std::string>`, objects or `js::value`; callbacks are `js::function`.

The headers are `extern "JS"` declarations (D-138): the classes (`EventEmitter`, `Stats`, `ChildProcess`, ...) are the
ones of Node.js, used only through pointers (`hash->update(text)`, D-140). A pointer converts to `js::value` by itself;
a value is taken as an object with `static_cast`: `static_cast<node::events::EventEmitter *>(value)`.

Needs `--platform node` or `mixed` (any target). See `bindings/README.md`.

## Coverage

`<node/path>`, `<node/os>`, `<node/events>`, `<node/process>`, `<node/fs>`, `<node/child_process>`,
`<node/querystring>`, `<node/url>`, `<node/util>`, `<node/buffer>`, `<node/stream>`, `<node/net>`, `<node/http>`, `<node/https>`, `<node/crypto>`, `<node/dns>`, `<node/readline>`, `<node/zlib>`, `<node/timers>`, `<node/string_decoder>`, `<node/tty>`, `<node/dgram>`, `<node/tls>`, `<node/http2>`, `<node/worker_threads>`, `<node/cluster>` and `<node/vm>` bind every public name
of their module (checked by `test/coverage.test.js`). The other
modules are partial; they are completed one at a time.

- Objects have no data members: `x->pathName()` reads a property and `x->setPathName(v)` writes
  it, in camelCase; functions and methods keep the names of Node.js (`os::homedir()`). `delete` is a C++
  keyword: `URLSearchParams` and `MIMEParams` call it `remove`. A missing value is an empty string.
- `buffer::Buffer` reads a byte with `at(i)` and writes it with `setAt(i, byte)`; the internal methods
  (`utf8Slice`, ...) are left out.
- The options of the stream constructors give the functions that implement them (`write`, `transform`, ...). `Duplex`
  derives `Readable` only (go through `js::value` to pass it as a `Writable`). `stream::promises` and
  `stream::consumers` are `stream/promises` and `stream/consumers`.
- `net::Server::address()` and `net::Socket::address()` give an `AddressInfo`. `headers()` is a `js::object`
  (`req->headers().get("host")`). The `timeout` of an `http::Server` is written with `setTimeout`, as in Node.js.
- In `<node/crypto>` data is a `js::value` (text or bytes) and binary results are `buffer::Buffer`. `export` is a C++
  keyword: `KeyObject` calls it `exportKey`. The Web Crypto API (`subtle()`) takes its parameters as `js::value`.
- `path::parse()` returns a `ParsedPath`; `path::posix()` and `path::win32()` give the two flavours.
- `os::cpus()`, `os::networkInterfaces(name)` and `os::userInfo()` return objects; `os::constants()` is a `js::value`.
- Event listeners take zero to three `js::value` parameters. To remove one later, keep it in a `js::function`.
- `process::stdoutStream()`, `stderrStream()` and `stdinStream()` are the standard streams (`stdout` is a C macro).
- The value `main` returns replaces `process::setExitCode()` when `main` ends.
- The error codes of `dns` are functions (`dns::NOTFOUND()`); `EOF` is a macro of C, so that one is
  `dns::EOFCODE()`. A query is `dns::resolveMx(host, callback)` or `dns::promises::resolveMx(host)`.
- `readline::createInterface(process::stdinStream(), process::stdoutStream())`; `readline::promises` has the
  `question` that returns a promise. The compressing streams of `zlib` share the base `zlib::Zlib`, which only
  exists in C++: derive from a concrete class.
- A worker or a cluster process runs the same output file: test `worker_threads::isMainThread()` or
  `cluster::isWorker()` at the start of `main`. A worker is `new worker_threads::Worker(process::argv()[1])`, and its
  `stdin`/`stdout`/`stderr` are `stdinStream()`, ... (C macros). The events of the cluster itself are on
  `cluster::emitter()`.
- The events of `http2` give `js::value`: a new stream is taken as
  `static_cast<http2::ServerHttp2Stream *>(value)`.
- `fs` comes in the three forms of Node.js: `fs::readFileSync(p)`, `fs::readFile(p, callback)` and
  `fs::promises::readFile(p)`. Text is UTF-8; `readFileBytesSync` / `writeFileBytesSync` handle binary data.
  Options are a `js::object`. `promises::open` is fulfilled with a value to take as `static_cast<fs::promises::FileHandle *>(value)`.
- `child_process::spawnSync` returns a `SpawnResult` with the output and the status; the asynchronous functions return a
  `ChildProcess`.
