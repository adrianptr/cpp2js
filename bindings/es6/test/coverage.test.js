'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var test = require('../../../test/harness').test;

// The modern members of each interface in <es6> (D-147); members of a base class are listed there.
var INTERFACES = {
  'dom6/web': {
    Element: 'children firstElementChild lastElementChild previousElementSibling nextElementSibling parentElement shadowRoot assignedSlot slot isConnected querySelector querySelectorAll closest matches remove append prepend before after replaceWith replaceChildren getRootNode toggleAttribute getAttributeNames attachShadow animate getAnimations scroll scrollTo scrollBy scrollIntoView requestFullscreen requestPointerLock ontouchstart ontouchend ontouchmove ontouchcancel onanimationstart onanimationend onanimationiteration ontransitionend onbeforeinput onselectstart onselectionchange onauxclick onfullscreenchange',
    HTMLElement: 'children firstElementChild lastElementChild previousElementSibling nextElementSibling parentElement shadowRoot assignedSlot slot isConnected querySelector querySelectorAll closest matches remove append prepend before after replaceWith replaceChildren getRootNode toggleAttribute getAttributeNames attachShadow animate getAnimations scroll scrollTo scrollBy scrollIntoView requestFullscreen requestPointerLock ontouchstart ontouchend ontouchmove ontouchcancel onanimationstart onanimationend onanimationiteration ontransitionend onbeforeinput onselectstart onselectionchange onauxclick onfullscreenchange',
    DocumentFragment: 'querySelector querySelectorAll append prepend replaceChildren children firstElementChild lastElementChild getElementById',
    ShadowRoot: 'mode host activeElement innerHTML',
    Document: 'querySelector querySelectorAll append prepend replaceChildren children firstElementChild lastElementChild documentElement head activeElement scrollingElement fullscreenElement pointerLockElement body getElementById createElement createElementNS createDocumentFragment elementFromPoint elementsFromPoint getElementsByTagName getElementsByClassName exitFullscreen exitPointerLock ontouchstart ontouchend ontouchmove onselectionchange onfullscreenchange onpointerlockchange',
    Window: 'document navigator crypto caches customElements scrollX scrollY isSecureContext fetch queueMicrotask structuredClone requestIdleCallback cancelIdleCallback createImageBitmap reportError onunhandledrejection onrejectionhandled onvisibilitychange onpointerdown onpointerup onpointermove',
    Navigator: 'clipboard mediaDevices serviceWorker permissions storage wakeLock locks languages hardwareConcurrency deviceMemory share canShare sendBeacon vibrate getBattery getGamepads',
    Clipboard: 'readText writeText read write',
    Permissions: 'query',
    PermissionStatus: 'state name onchange',
    StorageManager: 'estimate persist persisted',
    WakeLock: 'request',
    WakeLockSentinel: 'released type release onrelease',
    LockManager: 'request query',
    BatteryManager: 'charging chargingTime dischargingTime level onchargingchange onlevelchange',
    GamepadButton: 'pressed touched value',
    Gamepad: 'id mapping index connected axes buttons timestamp',
    HTMLDialogElement: 'open returnValue show showModal close',
    HTMLTemplateElement: 'content',
    HTMLSlotElement: 'name assignedNodes assignedElements',
    HTMLDetailsElement: 'open',
    HTMLMeterElement: 'value min max low high optimum',
    HTMLOutputElement: 'value defaultValue name',
    HTMLTimeElement: 'dateTime',
    HTMLDataElement: 'value',
    HTMLPictureElement: '',
    HTMLImageElement: 'srcset sizes loading decoding currentSrc decode',
    HTMLInputElement: 'showPicker reportValidity',
    HTMLFormElement: 'requestSubmit reportValidity',
    HTMLMediaElement: 'srcObject play setSinkId',
    HTMLVideoElement: 'srcObject play requestPictureInPicture',
    HTMLCanvasElement: 'captureStream',
    CanvasRenderingContext2D: 'filter imageSmoothingQuality direction imageSmoothingEnabled ellipse roundRect resetTransform getTransform reset fill stroke clip',
    Path2D: 'addPath moveTo lineTo closePath rect roundRect arc arcTo ellipse bezierCurveTo quadraticCurveTo',
    ImageBitmap: 'width height close',
    OffscreenCanvas: 'width height getContext convertToBlob transferToImageBitmap',
    Animation: 'currentTime startTime playbackRate playState finished ready play pause cancel finish reverse onfinish oncancel',
    Touch: 'identifier clientX clientY pageX pageY screenX screenY target radiusX radiusY force',
    TouchEvent: 'touches targetTouches changedTouches altKey ctrlKey shiftKey metaKey',
    Headers: 'append delete get has set forEach',
    Body: 'bodyUsed body text json arrayBuffer blob formData',
    Response: 'ok redirected status statusText url type headers clone',
    Request: 'url method mode credentials cache redirect referrer integrity destination headers signal clone',
    AbortSignal: 'aborted reason throwIfAborted onabort',
    AbortController: 'signal abort',
    URL: 'href protocol username password host hostname port pathname search hash origin searchParams toString toJSON',
    URLSearchParams: 'append delete get getAll has set sort forEach toString',
    ReadableStream: 'locked getReader cancel',
    ReadableStreamDefaultReader: 'read cancel releaseLock',
    EventSource: 'url readyState withCredentials close onopen onerror onmessage',
    BroadcastChannel: 'name postMessage close onmessage',
    TextEncoder: 'encode',
    TextDecoder: 'encoding decode',
    Crypto: 'subtle getRandomValues randomUUID',
    SubtleCrypto: 'digest encrypt decrypt sign verify generateKey importKey exportKey deriveBits deriveKey wrapKey unwrapKey',
    CacheStorage: 'open match has delete keys',
    Cache: 'match add addAll put delete keys',
    CustomElementRegistry: 'define get whenDefined',
    IntersectionObserverEntry: 'target isIntersecting intersectionRatio time boundingClientRect intersectionRect rootBounds',
    IntersectionObserver: 'observe unobserve disconnect takeRecords',
    ResizeObserverEntry: 'target contentRect',
    ResizeObserver: 'observe unobserve disconnect',
    PerformanceObserverEntryList: 'getEntries getEntriesByName getEntriesByType',
    PerformanceObserver: 'observe disconnect',
    ServiceWorkerContainer: 'controller ready register getRegistration onmessage oncontrollerchange',
    ServiceWorkerRegistration: 'installing waiting active scope update unregister showNotification onupdatefound',
    ServiceWorker: 'scriptURL state postMessage onstatechange',
    Notification: 'title body tag close onclick onclose onshow onerror',
    NotificationPermissions: 'permission requestPermission',
    MediaDevices: ''
  },
  'dom6/webgl': {
    WebGLRenderingContext: 'drawingBufferWidth drawingBufferHeight canvas activeTexture attachShader bindAttribLocation bindBuffer bindFramebuffer bindRenderbuffer bindTexture blendColor blendEquation blendEquationSeparate blendFunc blendFuncSeparate bufferData bufferSubData checkFramebufferStatus clear clearColor clearDepth clearStencil colorMask compileShader compressedTexImage2D compressedTexSubImage2D copyTexImage2D copyTexSubImage2D createBuffer createFramebuffer createProgram createRenderbuffer createShader createTexture cullFace deleteBuffer deleteFramebuffer deleteProgram deleteRenderbuffer deleteShader deleteTexture depthFunc depthMask depthRange detachShader disable disableVertexAttribArray drawArrays drawElements enable enableVertexAttribArray finish flush framebufferRenderbuffer framebufferTexture2D frontFace generateMipmap getActiveAttrib getActiveUniform getAttachedShaders getAttribLocation getBufferParameter getContextAttributes getError getExtension getFramebufferAttachmentParameter getParameter getProgramInfoLog getProgramParameter getRenderbufferParameter getShaderInfoLog getShaderParameter getShaderPrecisionFormat getShaderSource getSupportedExtensions getTexParameter getUniform getUniformLocation getVertexAttrib getVertexAttribOffset hint isBuffer isContextLost isEnabled isFramebuffer isProgram isRenderbuffer isShader isTexture lineWidth linkProgram pixelStorei polygonOffset readPixels renderbufferStorage sampleCoverage scissor shaderSource stencilFunc stencilFuncSeparate stencilMask stencilMaskSeparate stencilOp stencilOpSeparate texImage2D texParameterf texParameteri texSubImage2D uniform1f uniform1fv uniform1i uniform1iv uniform2f uniform2fv uniform2i uniform2iv uniform3f uniform3fv uniform3i uniform3iv uniform4f uniform4fv uniform4i uniform4iv uniformMatrix2fv uniformMatrix3fv uniformMatrix4fv useProgram validateProgram vertexAttrib1f vertexAttrib1fv vertexAttrib2f vertexAttrib2fv vertexAttrib3f vertexAttrib3fv vertexAttrib4f vertexAttrib4fv vertexAttribPointer viewport',
    WebGL2RenderingContext: 'beginQuery beginTransformFeedback bindBufferBase bindBufferRange bindSampler bindTransformFeedback bindVertexArray blitFramebuffer bufferData bufferSubData clearBufferfi clearBufferfv clearBufferiv clearBufferuiv clientWaitSync compressedTexImage2D compressedTexImage3D compressedTexSubImage2D compressedTexSubImage3D copyBufferSubData copyTexSubImage3D createQuery createSampler createTransformFeedback createVertexArray deleteQuery deleteSampler deleteSync deleteTransformFeedback deleteVertexArray drawArraysInstanced drawBuffers drawElementsInstanced drawRangeElements endQuery endTransformFeedback fenceSync framebufferTextureLayer getActiveUniformBlockName getActiveUniformBlockParameter getActiveUniforms getBufferSubData getFragDataLocation getIndexedParameter getInternalformatParameter getQuery getQueryParameter getSamplerParameter getSyncParameter getTransformFeedbackVarying getUniformBlockIndex getUniformIndices invalidateFramebuffer invalidateSubFramebuffer isQuery isSampler isSync isTransformFeedback isVertexArray pauseTransformFeedback readBuffer readPixels renderbufferStorageMultisample resumeTransformFeedback samplerParameterf samplerParameteri texImage2D texImage3D texStorage2D texStorage3D texSubImage2D texSubImage3D transformFeedbackVaryings uniform1fv uniform1iv uniform1ui uniform1uiv uniform2fv uniform2iv uniform2ui uniform2uiv uniform3fv uniform3iv uniform3ui uniform3uiv uniform4fv uniform4iv uniform4ui uniform4uiv uniformBlockBinding uniformMatrix2fv uniformMatrix2x3fv uniformMatrix2x4fv uniformMatrix3fv uniformMatrix3x2fv uniformMatrix3x4fv uniformMatrix4fv uniformMatrix4x2fv uniformMatrix4x3fv vertexAttribDivisor vertexAttribI4i vertexAttribI4iv vertexAttribI4ui vertexAttribI4uiv vertexAttribIPointer waitSync'
  }
};

test('<es6>: every listed member of the modern interfaces has a binding (D-147)', function () {
  Object.keys(INTERFACES).forEach(function (header) {
    var text = fs.readFileSync(path.join(__dirname, '../include', header), 'utf8');
    Object.keys(INTERFACES[header]).forEach(function (name) {
      var found = new RegExp('^class ' + name + ' : public [\\w:]+ \\{$([^]*?)^\\};$', 'm').exec(text);
      assert.ok(found, name);
      assert.deepEqual(INTERFACES[header][name].split(' ').filter(Boolean).filter(function (member) {
        return !new RegExp('js::name\\("' + member + '"\\)|[ *]' + member + '\\(').test(found[1]);
      }), [], name);
    });
  });
});
