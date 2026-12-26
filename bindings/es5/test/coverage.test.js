'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var test = require('../../../test/harness').test;

// The members of each interface in IE11, the baseline of <es5> (D-146); members of a base class are listed there.
var INTERFACES = {
  'dom/core': {
    EventTarget: 'addEventListener removeEventListener dispatchEvent',
    Event: 'type target currentTarget eventPhase bubbles cancelable defaultPrevented isTrusted timeStamp preventDefault stopPropagation stopImmediatePropagation initEvent clientX clientY button keyCode key shiftKey ctrlKey altKey',
    UIEvent: 'view detail initUIEvent',
    MouseEvent: 'screenX screenY pageX pageY offsetX offsetY x y buttons which metaKey relatedTarget getModifierState initMouseEvent',
    KeyboardEvent: 'charCode which location char locale repeat metaKey getModifierState',
    WheelEvent: 'deltaX deltaY deltaZ deltaMode',
    PointerEvent: 'pointerId tiltX tiltY width height pressure pointerType isPrimary',
    FocusEvent: 'relatedTarget',
    CompositionEvent: 'data',
    DataTransfer: 'dropEffect effectAllowed types files getData setData clearData',
    DragEvent: 'dataTransfer',
    ClipboardEvent: 'clipboardData',
    CustomEvent: 'detail initCustomEvent',
    MessageEvent: 'data source origin',
    ProgressEvent: 'lengthComputable loaded total',
    ErrorEvent: 'message filename lineno colno error',
    PopStateEvent: 'state',
    StorageEvent: 'oldValue newValue url storageArea',
    PageTransitionEvent: 'persisted',
    BeforeUnloadEvent: 'returnValue',
    CloseEvent: 'code reason wasClean',
    AnimationEvent: 'animationName elapsedTime',
    TransitionEvent: 'propertyName elapsedTime',
    Node: 'nodeType nodeName localName namespaceURI prefix nodeValue textContent parentNode firstChild lastChild previousSibling nextSibling parentElement childNodes ownerDocument appendChild insertBefore removeChild replaceChild cloneNode hasChildNodes hasAttributes normalize contains compareDocumentPosition isEqualNode isSameNode isSupported lookupPrefix lookupNamespaceURI isDefaultNamespace',
    CharacterData: 'data length substringData appendData insertData deleteData replaceData',
    Text: 'wholeText splitText replaceWholeText',
    ProcessingInstruction: 'target',
    Attr: 'name value specified ownerElement',
    NamedNodeMap: 'length item getNamedItem setNamedItem removeNamedItem getNamedItemNS setNamedItemNS removeNamedItemNS',
    DOMTokenList: 'length item contains add remove toggle toString',
    ClientRect: 'top right bottom left width height',
    Element: 'tagName id className innerHTML outerHTML clientTop clientLeft clientWidth clientHeight offsetWidth offsetHeight scrollWidth scrollHeight childElementCount scrollTop scrollLeft attributes classList children firstElementChild lastElementChild previousElementSibling nextElementSibling style getAttribute setAttribute removeAttribute hasAttribute getAttributeNS setAttributeNS removeAttributeNS hasAttributeNS getAttributeNode setAttributeNode removeAttributeNode getAttributeNodeNS setAttributeNodeNS querySelector querySelectorAll getElementsByTagName getElementsByTagNameNS getElementsByClassName getBoundingClientRect getClientRects scrollIntoView insertAdjacentHTML insertAdjacentElement insertAdjacentText setPointerCapture releasePointerCapture focus blur click value checked disabled',
    HTMLElement: 'title lang dir accessKey contentEditable innerText outerText tabIndex draggable hidden spellcheck isContentEditable offsetTop offsetLeft offsetParent dataset onclick ondblclick onmousedown onmouseup onmousemove onmouseover onmouseout onmouseenter onmouseleave oncontextmenu onwheel onkeydown onkeyup onkeypress onfocus onblur onchange oninput onsubmit onreset onselect onload onerror onscroll ondrag ondragstart ondragend ondragenter ondragleave ondragover ondrop oncopy oncut onpaste onpointerdown onpointerup onpointermove onpointerover onpointerout onpointerenter onpointerleave onpointercancel',
    DocumentType: 'name publicId systemId',
    DocumentFragment: 'querySelector querySelectorAll',
    DOMImplementation: 'createDocument createDocumentType createHTMLDocument hasFeature',
    Document: 'doctype documentElement head activeElement body title cookie domain designMode dir URL documentURI referrer readyState characterSet charset compatMode lastModified visibilityState hidden defaultView location implementation forms images links anchors scripts embeds plugins styleSheets createElement createElementNS createTextNode createComment createCDATASection createProcessingInstruction createDocumentFragment createAttribute createAttributeNS createEvent createRange createTreeWalker createNodeIterator getElementById getElementsByName getElementsByTagName getElementsByTagNameNS getElementsByClassName querySelector querySelectorAll importNode adoptNode elementFromPoint hasFocus getSelection open close write writeln execCommand queryCommandEnabled queryCommandIndeterm queryCommandState queryCommandSupported queryCommandValue onreadystatechange onvisibilitychange onclick ondblclick onmousedown onmouseup onmousemove onkeydown onkeyup onkeypress',
    Range: 'startContainer endContainer commonAncestorContainer startOffset endOffset collapsed setStart setEnd setStartBefore setStartAfter setEndBefore setEndAfter collapse selectNode selectNodeContents compareBoundaryPoints deleteContents extractContents cloneContents insertNode surroundContents cloneRange detach toString getBoundingClientRect getClientRects createContextualFragment',
    Selection: 'anchorNode focusNode anchorOffset focusOffset rangeCount isCollapsed type getRangeAt addRange removeRange removeAllRanges collapse collapseToStart collapseToEnd selectAllChildren deleteFromDocument containsNode toString',
    TreeWalker: 'root whatToShow currentNode parentNode firstChild lastChild previousSibling nextSibling previousNode nextNode',
    NodeIterator: 'root whatToShow nextNode previousNode detach',
    MutationRecord: 'type attributeName attributeNamespace oldValue target previousSibling nextSibling addedNodes removedNodes',
    MutationObserver: 'observe disconnect takeRecords',
    DOMParser: 'parseFromString',
    XMLSerializer: 'serializeToString'
  },
  'dom/html': {
    ValidityState: 'valueMissing typeMismatch patternMismatch tooLong rangeUnderflow rangeOverflow stepMismatch badInput customError valid',
    HTMLAnchorElement: 'href target rel rev charset coords hreflang name shape type text hash host hostname pathname port protocol search toString',
    HTMLAreaElement: 'alt coords shape href target hash host hostname pathname port protocol search noHref toString',
    HTMLBaseElement: 'href target',
    HTMLBodyElement: 'text link vLink aLink bgColor background onbeforeunload onhashchange onmessage onoffline ononline onpagehide onpageshow onpopstate onresize onstorage onunload',
    HTMLBRElement: 'clear',
    HTMLButtonElement: 'name type value formAction formEnctype formMethod formTarget autofocus disabled formNoValidate form validity validationMessage willValidate checkValidity setCustomValidity',
    HTMLDataListElement: 'options',
    HTMLDListElement: 'compact',
    HTMLDivElement: 'align',
    HTMLEmbedElement: 'src type width height name',
    HTMLFieldSetElement: 'name disabled type validationMessage form elements validity willValidate checkValidity setCustomValidity',
    HTMLFormElement: 'acceptCharset action autocomplete encoding enctype method name target noValidate length elements submit reset checkValidity',
    HTMLHeadElement: '',
    HTMLHeadingElement: 'align',
    HTMLHRElement: 'align color width size noShade',
    HTMLHtmlElement: 'version',
    HTMLIFrameElement: 'src name width height frameBorder scrolling marginWidth marginHeight align longDesc allowFullscreen sandbox contentDocument contentWindow',
    HTMLImageElement: 'src alt crossOrigin useMap longDesc name align border width height hspace vspace isMap naturalWidth naturalHeight complete',
    HTMLInputElement: 'accept align alt autocomplete defaultValue formAction formEnctype formMethod formTarget max min name pattern placeholder src step type useMap value autofocus checked defaultChecked disabled formNoValidate indeterminate multiple readOnly required height width maxLength size selectionStart selectionEnd valueAsNumber valueAsDate files list form validity validationMessage willValidate select setSelectionRange checkValidity setCustomValidity stepUp stepDown',
    HTMLLabelElement: 'htmlFor form',
    HTMLLegendElement: 'align form',
    HTMLLIElement: 'value type',
    HTMLLinkElement: 'href rel rev type media charset hreflang target disabled sheet',
    HTMLMapElement: 'name areas',
    HTMLMenuElement: 'compact',
    HTMLMetaElement: 'content httpEquiv name scheme',
    HTMLModElement: 'cite dateTime',
    HTMLObjectElement: 'data type name useMap width height align archive code codeBase codeType standby border declare contentDocument form validity validationMessage willValidate checkValidity setCustomValidity',
    HTMLOListElement: 'start type compact',
    HTMLOptGroupElement: 'disabled label',
    HTMLOptionElement: 'defaultSelected disabled selected label text value index form',
    HTMLParagraphElement: 'align',
    HTMLParamElement: 'name value type valueType',
    HTMLPreElement: 'width',
    HTMLProgressElement: 'value max position',
    HTMLQuoteElement: 'cite',
    HTMLScriptElement: 'src type charset text crossOrigin htmlFor event async defer',
    HTMLSelectElement: 'autofocus disabled multiple required length selectedIndex size name value type validationMessage form options validity willValidate add remove item namedItem checkValidity setCustomValidity',
    HTMLSourceElement: 'src type media',
    HTMLSpanElement: '',
    HTMLStyleElement: 'media type disabled sheet',
    HTMLTableCaptionElement: 'align',
    HTMLTableCellElement: 'colSpan rowSpan headers abbr axis align vAlign bgColor width height noWrap cellIndex',
    HTMLTableColElement: 'span width align vAlign',
    HTMLTableElement: 'caption tHead tFoot rows tBodies align bgColor border cellPadding cellSpacing frame rules summary width createCaption deleteCaption createTHead deleteTHead createTFoot deleteTFoot createTBody insertRow deleteRow',
    HTMLTableRowElement: 'rowIndex sectionRowIndex cells align vAlign bgColor insertCell deleteCell',
    HTMLTableSectionElement: 'rows align vAlign insertRow deleteRow',
    HTMLTextAreaElement: 'defaultValue name placeholder value wrap autofocus disabled readOnly required cols rows maxLength selectionStart selectionEnd type validationMessage textLength form validity willValidate select setSelectionRange checkValidity setCustomValidity',
    HTMLTitleElement: 'text',
    HTMLTrackElement: 'kind src srclang label default readyState track',
    HTMLUListElement: 'type compact',
    HTMLUnknownElement: ''
  },
  'dom/window': {
    Storage: 'length key getItem setItem removeItem clear',
    Location: 'href protocol host hostname port pathname search hash origin assign replace reload toString',
    History: 'length state back forward go pushState replaceState',
    Screen: 'width height availWidth availHeight colorDepth pixelDepth',
    GeolocationCoordinates: 'latitude longitude accuracy altitude altitudeAccuracy heading speed',
    GeolocationPosition: 'coords timestamp',
    GeolocationPositionError: 'code message',
    Geolocation: 'getCurrentPosition watchPosition clearWatch',
    Navigator: 'userAgent appName appVersion appCodeName platform product vendor language onLine cookieEnabled maxTouchPoints geolocation plugins mimeTypes javaEnabled',
    PerformanceEntry: 'name entryType startTime duration',
    PerformanceTiming: 'navigationStart unloadEventStart unloadEventEnd redirectStart redirectEnd fetchStart domainLookupStart domainLookupEnd connectStart connectEnd secureConnectionStart requestStart responseStart responseEnd domLoading domInteractive domContentLoadedEventStart domContentLoadedEventEnd domComplete loadEventStart loadEventEnd',
    PerformanceNavigation: 'type redirectCount',
    Performance: 'timing navigation now mark measure getEntries getEntriesByName getEntriesByType clearMarks clearMeasures clearResourceTimings',
    MediaQueryList: 'media matches addListener removeListener',
    Console: 'dir dirxml clear count group groupCollapsed groupEnd time timeEnd profile profileEnd',
    Window: 'document location history navigator screen performance console localStorage sessionStorage window self frames parent top opener frameElement length innerWidth innerHeight outerWidth outerHeight screenX screenY screenLeft screenTop pageXOffset pageYOffset devicePixelRatio closed name status alert confirm prompt print open close focus blur postMessage scroll scrollTo scrollBy moveTo moveBy resizeTo resizeBy setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame getComputedStyle matchMedia getSelection atob btoa onload onunload onbeforeunload onresize onscroll onhashchange onpopstate onmessage onstorage ononline onoffline onerror onfocus onblur onpagehide onpageshow ondevicemotion ondeviceorientation onclick onkeydown onkeyup onmousemove onmousedown onmouseup'
  },
  'dom/css': {
    CSSStyleDeclaration: 'alignContent alignItems alignSelf animation animationDelay animationDirection animationDuration animationFillMode animationIterationCount animationName animationPlayState animationTimingFunction backfaceVisibility background backgroundAttachment backgroundClip backgroundColor backgroundImage backgroundOrigin backgroundPosition backgroundRepeat backgroundSize border borderBottom borderBottomColor borderBottomLeftRadius borderBottomRightRadius borderBottomStyle borderBottomWidth borderCollapse borderColor borderImage borderImageOutset borderImageRepeat borderImageSlice borderImageSource borderImageWidth borderLeft borderLeftColor borderLeftStyle borderLeftWidth borderRadius borderRight borderRightColor borderRightStyle borderRightWidth borderSpacing borderStyle borderTop borderTopColor borderTopLeftRadius borderTopRightRadius borderTopStyle borderTopWidth borderWidth bottom boxShadow boxSizing breakAfter breakBefore breakInside captionSide clear clip clipPath clipRule color columnCount columnFill columnGap columnRule columnRuleColor columnRuleStyle columnRuleWidth columns columnSpan columnWidth content counterIncrement counterReset cssFloat cssText cursor direction display dominantBaseline emptyCells enableBackground fill fillOpacity fillRule filter flex flexBasis flexDirection flexFlow flexGrow flexShrink flexWrap floodColor floodOpacity font fontFamily fontFeatureSettings fontSize fontSizeAdjust fontStretch fontStyle fontVariant fontWeight glyphOrientationHorizontal glyphOrientationVertical height justifyContent left letterSpacing lightingColor lineHeight listStyle listStyleImage listStylePosition listStyleType margin marginBottom marginLeft marginRight marginTop marker markerEnd markerMid markerStart mask maxHeight maxWidth minHeight minWidth opacity order orphans outline outlineColor outlineStyle outlineWidth overflow overflowX overflowY padding paddingBottom paddingLeft paddingRight paddingTop pageBreakAfter pageBreakBefore pageBreakInside perspective perspectiveOrigin pointerEvents position quotes right rubyAlign rubyOverhang rubyPosition stopColor stopOpacity stroke strokeDasharray strokeDashoffset strokeLinecap strokeLinejoin strokeMiterlimit strokeOpacity strokeWidth tableLayout textAlign textAlignLast textAnchor textDecoration textIndent textJustify textOverflow textShadow textTransform textUnderlinePosition top touchAction transform transformOrigin transformStyle transition transitionDelay transitionDuration transitionProperty transitionTimingFunction unicodeBidi verticalAlign visibility whiteSpace widows width wordBreak wordSpacing wordWrap writingMode zIndex zoom length parentRule item getPropertyValue getPropertyPriority setProperty removeProperty',
    MediaList: 'mediaText length item appendMedium deleteMedium',
    StyleSheet: 'type href title ownerNode parentStyleSheet media disabled',
    CSSStyleSheet: 'cssRules ownerRule insertRule deleteRule addRule removeRule',
    CSSRule: 'cssText type parentRule parentStyleSheet',
    CSSStyleRule: 'selectorText style',
    CSSImportRule: 'href media styleSheet',
    CSSMediaRule: 'media cssRules insertRule deleteRule',
    CSSFontFaceRule: 'style',
    CSSPageRule: 'selectorText style',
    CSSKeyframesRule: 'name cssRules appendRule deleteRule findRule',
    CSSKeyframeRule: 'keyText style',
    CSSNamespaceRule: 'namespaceURI prefix'
  }
};

test('<es5>: every member of the IE11 interfaces has a binding (D-146)', function () {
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
