#include <es6>
#include <string>

int main() {
  es6::Element *status = es6::document()->getElementById("status");
  status->classList()->add("loading");

  es6::URL *url = new es6::URL("https://example.com/message.txt?lang=en");
  es6::console()->log(url->pathname(), url->searchParams()->get("lang"));

  es6::window()->fetch("message.txt")
      .then([](es6::Response *response) { return response->text(); })
      .done([status](js::value text) {
        status->setTextContent(text.to_string().c_str());
        status->classList()->remove("loading");
        es6::console()->log("shown:", status->textContent());
      });
}
