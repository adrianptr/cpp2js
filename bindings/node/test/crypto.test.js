'use strict';

var assert = require('assert');
var crypto = require('crypto');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <node/crypto>\n#include <cstdio>\n' +
  'namespace cr = node::crypto;\n' +
  'namespace buf = node::buffer;\n' +
  'int main() {\n' +
  '  cr::Hash *h = cr::createHash("sha256"); h->update("ab")->update("c");\n' +
  '  printf("%s\\n", h->digest("hex").c_str());\n' +
  '  printf("%s\\n", cr::hash("sha1", "abc").c_str());\n' +
  '  printf("%s\\n", cr::createHmac("sha1", "k")->update("abc")->digest("base64").c_str());\n' +
  '  buf::Buffer *key = buf::Buffer::alloc(32, 1), *iv = buf::Buffer::alloc(12, 2);\n' +
  '  cr::Cipheriv *c = cr::createCipheriv("aes-256-gcm", key, iv);\n' +
  '  std::string sealed = c->update("secret", "utf8", "hex"); sealed += c->final("hex");\n' +
  '  cr::Decipheriv *d = cr::createDecipheriv("aes-256-gcm", key, iv); d->setAuthTag(c->getAuthTag());\n' +
  '  std::string open = d->update(sealed, "hex", "utf8"); open += d->final("utf8");\n' +
  '  printf("%s %s\\n", sealed.c_str(), open.c_str());\n' +
  '  cr::KeyPair *pair = cr::generateKeyPairSync("ed25519");\n' +
  '  buf::Buffer *signature = cr::sign(js::value::null(), buf::Buffer::from("m"), pair->privateKey());\n' +
  '  cr::KeyObject *pub = static_cast<cr::KeyObject *>(pair->publicKey());\n' +
  '  printf("%d %s %s\\n", cr::verify(js::value::null(), buf::Buffer::from("m"), pub, signature),\n' +
  '    pub->type().c_str(), pub->asymmetricKeyType().c_str());\n' +
  '  cr::ECDH *a = cr::createECDH("prime256v1"), *b = cr::createECDH("prime256v1");\n' +
  '  a->generateKeys(); b->generateKeys();\n' +
  '  printf("%d\\n", a->computeSecret(b->getPublicKey())->equals(b->computeSecret(a->getPublicKey())));\n' +
  '  printf("%s\\n", cr::pbkdf2Sync("p", "s", 2, 8, "sha256")->toString("hex").c_str());\n' +
  '  printf("%d %d %d\\n", (int)cr::randomUUID().size(), cr::randomBytes(5)->length(), cr::randomInt(3) < 3);\n' +
  '  printf("%d %d %s\\n", cr::getHashes().index_of("sha256") >= 0, cr::getCipherInfo("aes-256-gcm")->keyLength(),\n' +
  '    cr::getCipherInfo("aes-256-gcm")->mode().c_str());\n' +
  '  printf("%d\\n", (int)cr::constant("RSA_PKCS1_OAEP_PADDING"));\n' +
  '  cr::subtle()->digest("SHA-1", buf::Buffer::from("abc")).done([](js::value v) {\n' +
  '    printf("%s\\n", node::buffer::Buffer::from(v, 0)->toString("hex").c_str());\n' +
  '  });\n' +
  '  return 0;\n' +
  '}\n';

test('<node/crypto>: the results are those of Node.js, es5 and es6', function () {
  var sha1 = crypto.createHash('sha1').update('abc').digest('hex');
  var cipher = crypto.createCipheriv('aes-256-gcm', Buffer.alloc(32, 1), Buffer.alloc(12, 2));
  var sealed = cipher.update('secret', 'utf8', 'hex') + cipher.final('hex');
  var expected = [crypto.createHash('sha256').update('abc').digest('hex'), sha1,
    crypto.createHmac('sha1', 'k').update('abc').digest('base64'), sealed + ' secret', '1 public ed25519', '1',
    crypto.pbkdf2Sync('p', 's', 2, 8, 'sha256').toString('hex'), '36 5 1', '1 32 gcm',
    String(crypto.constants.RSA_PKCS1_OAEP_PADDING), sha1, ''].join('\n');
  ['es5', 'es6'].forEach(function (target) {
    var result = support.build(PROGRAM, { target: target, platform: 'node' });
    var run;
    assert.ok(result.success, support.report(result));
    run = require('child_process').spawnSync(process.execPath, ['-e', result.files[0].contents],
      { encoding: 'utf8', timeout: 20000 });
    assert.equal(run.stderr, '', target);
    assert.equal(run.stdout, expected);
  });
});
