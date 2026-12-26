#include <es5>
#include <string>

int clicks = 0;

int main() {
  es5::Document *document = es5::document();
  es5::Element *button = document->getElementById("add");
  es5::Element *label = document->createElement("p");
  label->setTextContent("no clicks yet");
  document->body()->appendChild(label);

  button->addEventListener("click", [label](es5::Event *event) {
    clicks++;
    label->setTextContent(("clicks: " + std::to_string(clicks)).c_str());
    es5::console()->log(label->textContent());
  });
  es5::console()->log(label->textContent());
}
