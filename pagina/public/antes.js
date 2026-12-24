// roda antes da primeira pintura, para a página não piscar na cor ou na língua errada
(function () {
  var raiz = document.documentElement;
  var guardado = function (chave) {
    try {
      return localStorage.getItem(chave);
    } catch (e) {
      return null;
    }
  };
  var busca = new URLSearchParams(location.search);
  var luz = busca.get("luz") || guardado("luz") || (matchMedia("(prefers-color-scheme: dark)").matches ? "apagada" : "acesa");
  raiz.dataset.luz = luz === "apagada" ? "apagada" : "acesa";
  var idioma = busca.get("lang") || guardado("idioma") || (/^pt/i.test(navigator.language) ? "pt" : "en");
  if (idioma !== "pt") {
    raiz.lang = "en";
    raiz.classList.add("espera"); // o texto em português fica escondido até o inglês entrar no lugar
  }
})();
