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
    CSSStyleDeclaration: 'getPropertyValue setProperty removeProperty',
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
  }
};

test('<es5>: every member of the IE11 interfaces has a binding (D-146)', function () {
  Object.keys(INTERFACES).forEach(function (header) {
    var text = fs.readFileSync(path.join(__dirname, '../include', header), 'utf8');
    Object.keys(INTERFACES[header]).forEach(function (name) {
      var found = new RegExp('^class ' + name + ' : public [\\w:]+ \\{$([^]*?)^\\};$', 'm').exec(text);
      assert.ok(found, name);
      assert.deepEqual(INTERFACES[header][name].split(' ').filter(function (member) {
        return !new RegExp('js::name\\("' + member + '"\\)|[ *]' + member + '\\(').test(found[1]);
      }), [], name);
    });
  });
});
