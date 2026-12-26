#include <dom>
#include <string>

int main() {
  dom::Document *document = dom::document();
  dom::Element *input = document->getElementById("name");
  dom::Element *greeting = document->getElementById("greeting");

  std::string name = static_cast<dom::HTMLInputElement *>(static_cast<es5::Element *>(input))->value();
  greeting->setTextContent(("Hello, " + (name.empty() ? std::string("stranger") : name)).c_str());
  dom::console()->log(greeting->textContent());
}
