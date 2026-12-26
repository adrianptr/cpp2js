'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

// The exports of each module in Node.js 24; names starting with `_` are internal.
var EXPORTS = {
  path: ['resolve', 'normalize', 'isAbsolute', 'join', 'relative', 'toNamespacedPath', 'dirname', 'basename',
    'extname', 'format', 'parse', 'matchesGlob', 'sep', 'delimiter', 'win32', 'posix'],
  os: ['arch', 'availableParallelism', 'cpus', 'endianness', 'freemem', 'getPriority', 'homedir', 'hostname',
    'loadavg', 'networkInterfaces', 'platform', 'release', 'setPriority', 'tmpdir', 'totalmem', 'type', 'userInfo',
    'uptime', 'version', 'machine', 'constants', 'EOL', 'devNull'],
  // `init` and `usingDomains` are internal; the other names are the methods of EventEmitter.
  events: 'addAbortListener once on getEventListeners getMaxListeners listenerCount EventEmitter captureRejectionSymbol captureRejections EventEmitterAsyncResource errorMonitor defaultMaxListeners setMaxListeners addListener prependListener prependOnceListener removeListener off removeAllListeners listeners rawListeners eventNames emit'.split(' '),
  // Without the internals: moduleLoadList, binding, domain, reallyExit, openStdin.
  process: 'version versions arch platform release exitCode config dlopen uptime getActiveResourcesInfo loadEnvFile cpuUsage threadCpuUsage resourceUsage memoryUsage constrainedMemory availableMemory kill exit execve ref unref finalization register registerBeforeExit unregister hrtime bigint getuid geteuid getgid getegid getgroups allowedNodeEnvironmentFlags features setUncaughtExceptionCaptureCallback hasUncaughtExceptionCaptureCallback emitWarning nextTick sourceMapsEnabled setSourceMapsEnabled getBuiltinModule stdout stdin stderr abort umask chdir cwd initgroups setgroups setegid seteuid setgid setuid env title argv execArgv pid ppid execPath debugPort argv0 report writeReport getReport directory filename compact excludeNetwork signal reportOnFatalError reportOnSignal reportOnUncaughtException excludeEnv permission mainModule noDeprecation throwDeprecation traceDeprecation traceProcessWarnings channel connected send disconnect'.split(' '),
  fs: ('appendFile appendFileSync access accessSync chown chownSync chmod chmodSync close closeSync copyFile copyFileSync cp cpSync createReadStream createWriteStream exists existsSync fchown fchownSync fchmod fchmodSync fdatasync fdatasyncSync fstat fstatSync fsync fsyncSync ftruncate ftruncateSync futimes futimesSync glob globSync lchown lchownSync lchmod lchmodSync link linkSync lstat lstatSync lutimes lutimesSync mkdir mkdirSync mkdtemp mkdtempSync mkdtempDisposableSync open openSync openAsBlob readdir readdirSync read readSync readv readvSync readFile readFileSync readlink readlinkSync realpath realpathSync rename renameSync rm rmSync rmdir rmdirSync stat statfs statSync statfsSync symlink symlinkSync truncate truncateSync unwatchFile unlink unlinkSync utimes utimesSync watch watchFile writeFile writeFileSync write writeSync writev writevSync Dirent Stats ReadStream WriteStream FileReadStream FileWriteStream Utf8Stream Dir opendir opendirSync constants promises').split(' '),
  child_process: 'ChildProcess exec execFile execFileSync execSync fork spawn spawnSync'.split(' '),
  querystring: 'unescapeBuffer unescape escape stringify encode parse decode'.split(' '),
  url: 'Url parse resolve resolveObject format URL URLPattern URLSearchParams domainToASCII domainToUnicode pathToFileURL fileURLToPath fileURLToPathBuffer urlToHttpOptions'.split(' '),
  util: 'callbackify convertProcessSignalToExitCode debug debuglog deprecate format styleText formatWithOptions getCallSites getSystemErrorMap getSystemErrorName getSystemErrorMessage inherits inspect isArray isDeepStrictEqual promisify stripVTControlCharacters toUSVString transferableAbortSignal transferableAbortController aborted types parseEnv parseArgs TextDecoder TextEncoder MIMEType MIMEParams diff setTraceSigInt'.split(' '),
  buffer: 'Buffer SlowBuffer transcode isUtf8 isAscii kMaxLength kStringMaxLength btoa atob constants INSPECT_MAX_BYTES Blob resolveObjectURL File'.split(' '),
  stream: 'isDestroyed isDisturbed isErrored isReadable isWritable Readable Writable Duplex Transform PassThrough duplexPair pipeline addAbortSignal finished destroy compose setDefaultHighWaterMark getDefaultHighWaterMark promises Stream'.split(' '),
  net: 'BlockList SocketAddress connect createConnection createServer isIP isIPv4 isIPv6 Server Socket Stream getDefaultAutoSelectFamily setDefaultAutoSelectFamily getDefaultAutoSelectFamilyAttemptTimeout setDefaultAutoSelectFamilyAttemptTimeout'.split(' '),
  http: 'METHODS STATUS_CODES Agent ClientRequest IncomingMessage OutgoingMessage Server ServerResponse createServer validateHeaderName validateHeaderValue get request setMaxIdleHTTPParsers setGlobalProxyFromEnv maxHeaderSize globalAgent WebSocket CloseEvent MessageEvent'.split(' '),
  https: 'Agent globalAgent Server createServer get request'.split(' '),
  crypto: 'argon2 argon2Sync checkPrime checkPrimeSync createCipheriv createDecipheriv createDiffieHellman createDiffieHellmanGroup createECDH createHash createHmac createPrivateKey createPublicKey createSecretKey createSign createVerify diffieHellman generatePrime generatePrimeSync getCiphers getCipherInfo getCurves getDiffieHellman getHashes hkdf hkdfSync pbkdf2 pbkdf2Sync generateKeyPair generateKeyPairSync generateKey generateKeySync privateDecrypt privateEncrypt publicDecrypt publicEncrypt randomBytes randomFill randomFillSync randomInt randomUUID randomUUIDv7 scrypt scryptSync sign setEngine timingSafeEqual getFips setFips verify hash encapsulate decapsulate Certificate Cipheriv Decipheriv DiffieHellman DiffieHellmanGroup ECDH Hash Hmac KeyObject Sign Verify X509Certificate secureHeapUsed constants webcrypto subtle getRandomValues'.split(' '),
  dns: 'lookup lookupService Resolver getDefaultResultOrder setDefaultResultOrder setServers ADDRCONFIG ALL V4MAPPED NODATA FORMERR SERVFAIL NOTFOUND NOTIMP REFUSED BADQUERY BADNAME BADFAMILY BADRESP CONNREFUSED TIMEOUT EOF FILE NOMEM DESTRUCTION BADSTR BADFLAGS NONAME BADHINTS NOTINITIALIZED LOADIPHLPAPI ADDRGETNETWORKPARAMS CANCELLED getServers resolve resolve4 resolve6 resolveAny resolveCaa resolveCname resolveMx resolveNaptr resolveNs resolvePtr resolveSoa resolveSrv resolveTlsa resolveTxt reverse promises'.split(' '),
  readline: 'Interface clearLine clearScreenDown createInterface cursorTo emitKeypressEvents moveCursor promises Readline'.split(' '),
  zlib: 'crc32 Deflate Inflate Gzip Gunzip DeflateRaw InflateRaw Unzip BrotliCompress BrotliDecompress ZstdCompress ZstdDecompress deflate deflateSync gzip gzipSync deflateRaw deflateRawSync unzip unzipSync inflate inflateSync gunzip gunzipSync inflateRaw inflateRawSync brotliCompress brotliCompressSync brotliDecompress brotliDecompressSync zstdCompress zstdCompressSync zstdDecompress zstdDecompressSync createDeflate createInflate createDeflateRaw createInflateRaw createGzip createGunzip createUnzip createBrotliCompress createBrotliDecompress createZstdCompress createZstdDecompress constants codes'.split(' '),
  timers: 'setTimeout clearTimeout setImmediate clearImmediate setInterval clearInterval promises scheduler'.split(' '),
  string_decoder: ['StringDecoder'],
  tty: ['isatty', 'ReadStream', 'WriteStream'],
  // `_createSocketHandle` is internal.
  dgram: ['createSocket', 'Socket'],
  tls: 'CLIENT_RENEG_LIMIT CLIENT_RENEG_WINDOW DEFAULT_CIPHERS DEFAULT_ECDH_CURVE DEFAULT_MIN_VERSION DEFAULT_MAX_VERSION getCiphers rootCertificates getCACertificates setDefaultCACertificates convertALPNProtocols checkServerIdentity createSecureContext SecureContext TLSSocket Server createServer connect'.split(' '),
  http2: 'connect constants createServer createSecureServer getDefaultSettings getPackedSettings getUnpackedSettings performServerHandshake sensitiveHeaders Http2ServerRequest Http2ServerResponse'.split(' '),
  worker_threads: 'isInternalThread isMainThread MessagePort MessageChannel markAsUncloneable markAsUntransferable isMarkedAsUntransferable moveMessagePortToContext receiveMessageOnPort resourceLimits postMessageToThread threadId threadName SHARE_ENV Worker parentPort workerData BroadcastChannel setEnvironmentData getEnvironmentData locks'.split(' '),
  cluster: 'isWorker isMaster isPrimary Worker workers settings SCHED_NONE SCHED_RR schedulingPolicy setupPrimary setupMaster fork disconnect'.split(' '),
  vm: 'Script createContext createScript runInContext runInNewContext runInThisContext isContext compileFunction measureMemory constants'.split(' '),
  v8: 'cachedDataVersionTag getHeapSnapshot getHeapStatistics getHeapSpaceStatistics getHeapCodeStatistics getCppHeapStatistics setFlagsFromString Serializer Deserializer DefaultSerializer DefaultDeserializer deserialize takeCoverage stopCoverage serialize writeHeapSnapshot promiseHooks queryObjects startupSnapshot setHeapSnapshotNearHeapLimit GCProfiler isStringOneByteRepresentation startCpuProfile'.split(' '),
  perf_hooks: 'Performance PerformanceEntry PerformanceMark PerformanceMeasure PerformanceObserver PerformanceObserverEntryList PerformanceResourceTiming monitorEventLoopDelay eventLoopUtilization timerify createHistogram performance constants'.split(' '),
  assert: 'AssertionError CallTracker ok fail equal notEqual deepEqual notDeepEqual deepStrictEqual notDeepStrictEqual strictEqual notStrictEqual partialDeepStrictEqual match doesNotMatch throws rejects doesNotThrow doesNotReject ifError strict Assert'.split(' '),
  console: 'log info debug warn error dir time timeEnd timeLog trace assert clear count countReset group groupEnd table dirxml groupCollapsed Console profile profileEnd timeStamp context createTask'.split(' '),
  module: 'globalPaths isBuiltin createRequire syncBuiltinESMExports Module registerHooks builtinModules runMain register constants enableCompileCache findPackageJSON flushCompileCache getCompileCacheDir stripTypeScriptTypes findSourceMap SourceMap getSourceMapsSupport setSourceMapsSupport'.split(' '),
  async_hooks: 'AsyncLocalStorage createHook executionAsyncId triggerAsyncId executionAsyncResource asyncWrapProviders AsyncResource'.split(' '),
  diagnostics_channel: 'channel hasSubscribers subscribe tracingChannel unsubscribe Channel'.split(' '),
  inspector: 'open close url waitForDebugger console Session Network NetworkResources DOMStorage'.split(' '),
  test: 'expectFailure skip todo only after afterEach before beforeEach describe it run suite test mock snapshot assert'.split(' '),
  sqlite: 'DatabaseSync StatementSync Session constants backup'.split(' '),
  repl: 'start writer REPLServer REPL_MODE_SLOPPY REPL_MODE_STRICT Recoverable isValidSyntax'.split(' '),
  trace_events: 'createTracing getEnabledCategories'.split(' '),
  wasi: 'WASI'.split(' '),
  sea: 'isSea getAsset getRawAsset getAssetAsBlob getAssetKeys'.split(' ')
};

test('<node/path>, <node/os>, <node/events>, <node/process>, <node/fs>, <node/child_process>, <node/querystring>, <node/url>, <node/util>, <node/buffer>, <node/stream>, <node/net>, <node/http>, <node/https>, <node/crypto>, <node/dns>, <node/readline>, <node/zlib>, <node/timers>, <node/string_decoder>, <node/tty>, <node/dgram>, <node/tls>, <node/http2>, <node/worker_threads>, <node/cluster>, <node/vm>, <node/v8>, <node/perf_hooks>, <node/assert>, <node/console>, <node/module>, <node/async_hooks>, <node/diagnostics_channel>, <node/inspector>, <node/test>, <node/sqlite>, <node/repl>, <node/trace_events>, <node/wasi>, <node/sea>: every export of the module has a binding (D-135)', function () {
  Object.keys(EXPORTS).forEach(function (name) {
    var header = fs.readFileSync(path.join(__dirname, '../include/node', name), 'utf8');
    // Bound by name (a function, or `js::name`), by the emitter macro, or as a class, a type or a namespace.
    var missing = EXPORTS[name].filter(function (e) {
      return !new RegExp('"' + e + '"|CPP2JS_LISTENER\\([\\w *]+, ' + e + ',|\\b(class|namespace|typedef \\w+) ' + e + '\\b|' +
        '\\b' + e + '\\(')
        .test(header);
    });
    assert.deepEqual(missing, [], name);
  });
});

test('<node/fs>: every export of fs.promises has a binding (D-135)', function () {
  var header = fs.readFileSync(path.join(__dirname, '../include/node/fs'), 'utf8');
  var part = header.slice(header.indexOf('namespace promises {'));
  assert.deepEqual('access copyFile cp glob open opendir rename truncate rm rmdir mkdir readdir readlink symlink lstat stat statfs link unlink chmod lchmod lchown chown utimes lutimes realpath mkdtemp mkdtempDisposable writeFile appendFile readFile watch constants'.split(' ').filter(function (e) {
    return !new RegExp('"' + e + '"|\\b' + e + '\\(').test(part);
  }), []);
});

var PROGRAM = '#include <node/path>\n#include <node/os>\n#include <node/process>\n' +
  'namespace p = node::path;\n' +
  'namespace os = node::os;\n' +
  'int main() {\n' +
  '  std::string dir = "/a/b";\n' +
  '  p::ParsedPath f = p::parse("/x/y/z.tar.gz");\n' +
  '  std::string out = p::join(dir, "c", "..", "d") + " " + p::relative("/a/b/c", "/a/d") + " " + f.dir() + " " + f.name() + f.ext();\n' +
  '  f.setBase(""); f.setExt(".zip");\n' +
  '  out += " " + p::format(f) + " " + p::win32()->join("a", "b") + " " + p::posix()->sep() + p::delimiter();\n' +
  '  out += " " + os::type() + " " + os::endianness() + " " + std::to_string(os::loadAvg().size()) + " " + os::userInfo()->username() + " " + os::cpus()[0]->model() + " " + std::to_string(os::cpus()[0]->times()->idle() > 0);\n' +
  '  out += " " + std::to_string((int)os::cpus().size() == os::cpuCount()) + " " + std::to_string(os::constants().get("signals").get("SIGINT").to_int());\n' +
  '  out += " " + std::to_string(os::interfaceNames().size()) + " " + std::to_string(os::networkInterfaces("none").size());\n' +
  '  node::process::write(out.c_str());\n' +
  '  return 0;\n' +
  '}\n';

test('<node/path>, <node/os>: the values are those of Node.js, es5 and es6', function () {
  var nodePath = require('path');
  var os = require('os');
  var parsed = nodePath.parse('/x/y/z.tar.gz');
  var expected = [nodePath.join('/a/b', 'c', '..', 'd'), nodePath.relative('/a/b/c', '/a/d'), parsed.dir,
    parsed.name + parsed.ext, nodePath.format({ root: parsed.root, dir: parsed.dir, name: parsed.name, ext: '.zip' }),
    nodePath.win32.join('a', 'b'), '/' + nodePath.delimiter, os.type(), os.endianness(), os.loadavg().length,
    os.userInfo().username, os.cpus()[0].model, 1, 1, os.constants.signals.SIGINT, Object.keys(os.networkInterfaces()).length, 0].join(' ');
  ['es5', 'es6'].forEach(function (target) {
    var out = [];
    support.run(PROGRAM, { target: target, platform: 'node' }, { require: require,
      process: { exitCode: undefined, stdout: { write: function (s) { out.push(s); } } } });
    assert.equal(out.join(''), expected);
  });
});
