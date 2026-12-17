/* Prévia do construtor de quiz: o MESMO desenho da página do quiz no ar
   (instituto-quiz/site/index.html, portado 17/12/2026), sem banco, sem pixel,
   sem evento e sem envio. O construtor manda o quiz por postMessage
   ({tipo:'quiz', quiz:{schema, idioma, ddi_padrao}}) e manda {tipo:'ir', tela}
   quando a pessoa troca de página; esta janela só desenha.
   Mexeu no desenho do quiz no ar? Porte a mudança para cá, senão a prévia mente. */
(function(){
  'use strict';
  var tela = document.getElementById('tela');
  var progresso = document.getElementById('progresso');

  var quiz = null, perguntas = [], escalas = {}, escalasF = {};
  var respostas = {}, passo = 0;
  var pessoa = { sexo: null, nome: '', pais: null };
  // A lista de países do quiz no ar, embutida (quiz-previa-paises.js): a
  // prévia não consulta nada por fora.
  var paises = window.PREVIA_PAISES || [];

  var IDIOMA = 'pt', T = {}, faixaFrases = {}, titulosFaixa = {}, sexoOpcoes = [];
  var faixas = [], faixasIdioma = {}, faixaCorpo = {}, faixaChamada = {};

  function esc(x){
    return String(x == null ? '' : x)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function t(chave, padrao){ return T[chave] || padrao; }
  function es(){ return IDIOMA === 'es'; }

  function f(){ return pessoa.sexo === 'f'; }
  function primeiroNome(){ return (pessoa.nome || '').trim().split(/\s+/)[0] || ''; }
  function comNome(nome, frase){
    if (!nome) return frase;
    var i = frase.search(/\p{L}/u);
    if (i < 0) return nome + ', ' + frase;
    return nome + ', ' + frase.slice(0, i) +
           frase.charAt(i).toLowerCase() + frase.slice(i + 1);
  }

  // Em que tela a pessoa está: é o que permite redesenhar NO MESMO lugar
  // quando o construtor manda o quiz de novo a cada tecla.
  var telaAtual = 'carregando';
  function emTela(nome){ telaAtual = nome; }
  var ultimoRes = null;

  function pintarProgresso(){
    var bar = document.getElementById('barra');
    var pct = 16 + Math.round((passo / Math.max(1, perguntas.length)) * 84);
    progresso.style.width = pct + '%';
    if (bar) bar.setAttribute('aria-valuenow', pct);
  }

  function irPara(n){
    passo = n;
    pintarProgresso();
    window.scrollTo(0, 0);
    if (n < 0) n = passo = 0;
    if (n >= perguntas.length) { montarContato(); return; }
    emTela('pergunta_' + (n + 1));
    desenharPergunta(perguntas[n]);
  }

  function desenharPergunta(q){
    var multi = q.tipo === 'multi';
    // Em espanhol as opções vivem em opcoes_es; em português, em opcoes (o
    // sufixo do construtor é vazio).
    var proprias = q['opcoes_' + IDIOMA] || q.opcoes || null;
    var opcoes = proprias
      ? proprias.map(function(o){ return o.rotulo; })
      : ((f() && escalasF[q.escala]) || escalas[q.escala] || []);
    var enunciado = (f() && q['texto_' + IDIOMA + '_f']) || q['texto_' + IDIOMA]
                    || (f() && q.texto_f) || q.texto;
    var nome = primeiroNome();
    var atual = respostas[q.id];
    var foto = imagemDaPergunta(q);
    tela.innerHTML =
      (foto ? '<div class="perg-img"><img src="' + esc(foto) + '" alt="" loading="eager"></div>' : '') +
      '<p class="passo-n">' + t('rotulo_pergunta','Pergunta') + ' ' + (passo + 1) +
        ' ' + t('de','de') + ' ' + perguntas.length + '</p>' +
      '<h2 class="pergunta"></h2>' +
      '<div class="opcoes"></div>' +
      '<div class="barra-cta fixa barra-nav">' +
        '<button type="button" class="nav-ant">' + esc(t('anterior','← Anterior')) + '</button>' +
        '<button type="button" class="principal nav-sig">' + esc(t('siguiente','Siguiente →')) + '</button>' +
      '</div>';
    var sig = tela.querySelector('.nav-sig');
    var btAb = (quiz.schema['intro_' + IDIOMA] || {}).botao || {};
    if (btAb.cor) sig.style.background = btAb.cor;
    if (btAb.cor_texto) sig.style.color = btAb.cor_texto;
    var prox = perguntas[passo + 1], fotoProx = prox && imagemDaPergunta(prox);
    if (fotoProx) { var pre = new Image(); pre.src = fotoProx; }
    var chamado = (nome && (passo === 0 || passo === perguntas.length - 1))
      ? comNome(nome, enunciado || '')
      : (enunciado || '');
    tela.querySelector('h2').textContent = chamado;

    var caixa = tela.querySelector('.opcoes');
    var avancou = false;
    opcoes.forEach(function(rotulo, i){
      var b = document.createElement('button');
      b.type = 'button';
      var esta = multi
        ? (Array.isArray(atual) && atual.indexOf(proprias[i].valor) >= 0)
        : (proprias ? (atual === proprias[i].valor) : (atual === i));
      b.className = 'opcao' + (multi ? ' multi' : '') + (esta ? ' escolhida' : '');
      b.innerHTML = '<span class="marca"></span><span></span>';
      b.lastChild.textContent = rotulo;
      b.onclick = function(){
        // "Várias escolhas": cada toque acende ou apaga; quem avança é o botão.
        if (multi) {
          var lista = Array.isArray(respostas[q.id]) ? respostas[q.id] : (respostas[q.id] = []);
          var v = proprias[i].valor, j = lista.indexOf(v);
          if (j >= 0) { lista.splice(j, 1); b.classList.remove('escolhida'); }
          else { lista.push(v); b.classList.add('escolhida'); }
          sig.disabled = !lista.length;
          return;
        }
        if (avancou) return;
        avancou = true;
        caixa.querySelectorAll('.opcao').forEach(function(o){
          o.classList.remove('escolhida');
        });
        b.classList.add('escolhida'); sig.disabled = false;
        respostas[q.id] = proprias ? proprias[i].valor : i;
        // A pausa existe para a pessoa VER que a escolha foi registrada antes
        // de a tela trocar, igual ao quiz no ar.
        setTimeout(function(){ irPara(passo + 1); }, 300);
      };
      caixa.appendChild(b);
    });

    sig.disabled = multi ? !(Array.isArray(atual) && atual.length) : atual === undefined;
    sig.onclick = function(){ if (!sig.disabled) irPara(passo + 1); };
    tela.querySelector('.nav-ant').onclick = function(){
      if (passo > 0) irPara(passo - 1); else telaNome();
    };
  }

  function imagemDaPergunta(q){
    var im = q['imagem_' + IDIOMA] || q.imagem;
    if (!im) return '';
    if (typeof im === 'string') return im;
    return im[pessoa.sexo === 'm' ? 'm' : 'f'] || '';
  }

  function montarContato(){
    emTela('contato');
    progresso.style.width = '100%';
    var nome = primeiroNome();
    tela.innerHTML =
      '<p class="passo-n">' + t('contato_rotulo','Última pergunta') + '</p>' +
      '<h1></h1>' +
      '<p class="apoio">' + t('contato_apoio','A sua pontuação já está calculada.') + '</p>' +
      '<label class="campo"><span>' + t('contato_campo','Seu WhatsApp') + '</span>' +
        '<span class="fone-linha">' +
        '<select id="ddi" aria-label="' + esc(t('aria_ddi','Código do país')) + '"></select>' +
        '<input id="fone" type="tel" inputmode="numeric" autocomplete="tel"></span></label>' +
      '<p class="dica" id="dica"></p>' +
      '<button class="principal" id="enviar" disabled>' + t('contato_botao','Ver o meu resultado') + '</button>' +
      '<button class="voltar" type="button">' + t('voltar','← voltar') + '</button>';
    tela.querySelector('h1').textContent =
      comNome(nome, t('contato_titulo','Para onde envio o seu resultado?'));

    var sel = document.getElementById('ddi');
    var fone = document.getElementById('fone');
    var botao = document.getElementById('enviar');
    var dica = document.getElementById('dica');

    // País inicial = o do fuso do aparelho, como no quiz no ar.
    var fuso = '';
    try { fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var doFuso = paises.filter(function(p){ return fuso && (p.fusos || []).indexOf(fuso) >= 0; })[0];
    var inicial = doFuso ? doFuso.codigo : ((quiz && quiz.ddi_padrao) || 'BR');
    paises.forEach(function(pa){
      var o = document.createElement('option');
      o.value = pa.codigo;
      o.textContent = pa.bandeira + '  +' + pa.ddi;
      if (pa.codigo === inicial) o.selected = true;
      sel.appendChild(o);
    });

    function paisAtual(){
      var c = sel.value;
      return paises.filter(function(p){ return p.codigo === c; })[0] || null;
    }

    function validar(){
      var pa = paisAtual();
      var n = fone.value.replace(/\D/g, '').length;
      if (!pa) { botao.disabled = true; return; }
      var ok = n >= pa.min_digitos && n <= pa.max_digitos;
      dica.textContent = (n > 0 && !ok && pa.digitos_exatos)
        ? (pa.min_digitos === pa.max_digitos
             ? t('digitos_um','%s tem %d dígitos.').replace('%s',pa.nome).replace('%d',pa.min_digitos)
             : t('digitos_dois','%s tem %d ou %d dígitos.').replace('%s',pa.nome)
                 .replace('%d',pa.min_digitos).replace('%d',pa.max_digitos))
        : '';
      botao.disabled = !ok;
    }
    sel.onchange = function(){ pessoa.pais = paisAtual(); validar(); fone.focus(); };
    pessoa.pais = paisAtual();
    fone.oninput = validar;
    fone.onkeydown = function(e){ if (e.key === 'Enter' && !botao.disabled) botao.click(); };

    // Na prévia nada é enviado: a nota é somada aqui mesmo e o resultado abre.
    botao.onclick = function(){
      ultimoRes = calcular();
      mostrarResultado(ultimoRes);
      selarPrevia();
    };

    tela.querySelector('.voltar').onclick = function(){ irPara(perguntas.length - 1); };
  }

  function semMovimento(){
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  function pontuaveis(){
    return perguntas.filter(function(q){ return q.pontua; });
  }

  // A nota da prévia: soma das respostas de escala (o índice É a pontuação,
  // como no quiz no ar) e o máximo vem do tamanho das listas de opções.
  // No ar quem soma é a função do banco; aqui é só para o resultado abrir.
  function calcular(){
    var score = 0, maximo = 0;
    pontuaveis().forEach(function(q){
      var proprias = q['opcoes_' + IDIOMA] || q.opcoes;
      var ops = proprias || ((f() && escalasF[q.escala]) || escalas[q.escala] || []);
      maximo += Math.max(0, ops.length - 1);
      var v = respostas[q.id];
      if (typeof v === 'number') score += v;
    });
    var fx = faixas.filter(function(x){ return score >= x.de && score <= x.ate; })[0] || {};
    return {
      score: score, maximo: maximo || 28, faixa: fx.codigo, titulo: fx.titulo,
      aviso: ('aviso_' + IDIOMA) in (quiz.schema || {}) ? quiz.schema['aviso_' + IDIOMA]
             : (quiz.schema.aviso || '')
    };
  }

  // O selo da conferência do quiz no ar (?ver=): deixa dito que nada saiu daqui.
  function selarPrevia(){
    var selo = document.createElement('p');
    selo.className = 'selo-previa';
    selo.textContent = es() ? 'VISTA PREVIA · aquí no se envía nada'
                            : 'PRÉVIA · nada é enviado daqui';
    tela.insertBefore(selo, tela.firstChild);
  }

  function piorItem(){
    var alvo = null, maior = 0;
    pontuaveis().forEach(function(q){
      var v = respostas[q.id];
      if (typeof v === 'number' && v > maior) { maior = v; alvo = q; }
    });
    return alvo && maior ? (alvo['rotulo_' + IDIOMA] || '') : '';
  }

  function contar(el, alvo){
    if (alvo <= 0) { el.textContent = alvo; return; }
    var t0 = null;
    requestAnimationFrame(function passo(agora){
      if (t0 === null) t0 = agora;
      var k = Math.min(1, (agora - t0) / 900);
      el.textContent = Math.round(alvo * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(passo);
    });
  }

  function barraEscala(faixa, maximo, atraso){
    if (!faixas.length) return '';
    var trechos = faixas.map(function(f){
      var d = faixasIdioma[f.codigo] || {};
      return '<i style="flex:' + (f.ate - f.de + 1) +
             ';background:' + cor(d.cor, '#7f8a9c') + '"' +
             ' aria-label="' + esc(d.rotulo || '') + ' (' + f.de + '-' + f.ate + ')"' +
             (f.codigo === faixa ? ' class="sua"' : '') + '></i>';
    }).join('');
    return '<div class="escala surge"' + atraso + '><span class="marca"></span>' +
           '<div class="trilho">' + trechos + '</div>' +
           '<div class="limites"><span>0</span><span>' + maximo + '</span></div></div>';
  }

  function mostrarResultado(res){
    emTela('resultado');
    var cta  = quiz.schema.resultado_cta || {};
    var pior = (T.resultado_pior === '') ? null : piorItem();
    var n = 0;
    function atraso(){ return ' style="animation-delay:' + (n++ * 70) + 'ms"'; }

    tela.innerHTML =
      '<p class="passo-n surge"' + atraso() + '>' +
        esc(t('resultado_rotulo','seu resultado')) + '</p>' +
      '<div class="nota surge"' + atraso() + '><span id="conta">0</span>' +
        '<small> / ' + res.maximo + '</small></div>' +
      barraEscala(res.faixa, res.maximo, atraso()) +
      '<div class="faixa surge"' + atraso() + '></div>' +
      '<h1 class="surge"' + atraso() + '></h1>' +
      (pior ? '<p class="pior surge"' + atraso() + '></p>' : '') +
      (faixaCorpo[res.faixa] ? '<p class="apoio surge"' + atraso() + '></p>' : '') +
      (cta.url ? ((cta.imagens || []).length ? '<div class="res-car surge"' + atraso() + '><div class="res-pista">' +
                   cta.imagens.map(function(u, i){ return '<figure><img src="' + esc(u) + '" alt="" loading="' + (i ? 'lazy' : 'eager') + '"></figure>'; }).join('') +
                   '</div>' + (cta.imagens.length > 1 ? '<div class="res-passos"><button type="button" data-r="-1" aria-label="Anterior">&#8249;</button>' +
                   '<span class="res-conta">1 / ' + cta.imagens.length + '</span><button type="button" data-r="1" aria-label="Siguiente">&#8250;</button></div>' : '') +
                   '</div>' : '') +
                 (faixaChamada[res.faixa] ? '<p class="chamada surge"' + atraso() + '></p>' : '') : '') +
      (res.aviso ? '<p class="aviso surge"' + atraso() + '></p>' : '') +
      (cta.url ? '<div class="barra-cta fixa">' +
                 '<a class="cta-res' + (cta.pulsar ? ' pulsa' : '') + '" href="' + esc(cta.url) + '"' +
                 ' target="_blank" rel="noopener">' +
                 esc(cta.texto || '') + '</a></div>' : '');

    var pilula = tela.querySelector('.faixa');
    pilula.textContent = tituloTraduzido(res.faixa) || res.titulo || '';
    tela.querySelector('h1').textContent = tituloDaFaixa(res.faixa);
    if (faixaCorpo[res.faixa]) tela.querySelector('.apoio').textContent = faixaCorpo[res.faixa];
    if (res.aviso) tela.querySelector('.aviso').textContent = res.aviso;
    if (cta.url) {
      var bcta = tela.querySelector('.cta-res');
      if (cta.cor) bcta.style.background = cta.cor;
      if (cta.cor_texto) bcta.style.color = cta.cor_texto;
      if (cta.cor_pulso) bcta.style.setProperty('--pulso', cta.cor_pulso);
      if (faixaChamada[res.faixa]) tela.querySelector('.chamada').textContent =
        preencherNome(faixaChamada[res.faixa]);
      var rc = tela.querySelector('.res-car');
      if (rc && rc.querySelector('.res-conta')) {
        var rp = rc.querySelector('.res-pista'), rn = rp.children.length, ri = 0, rt = null;
        var rconta = rc.querySelector('.res-conta');
        var rpinta = function(){ rconta.textContent = (ri + 1) + ' / ' + rn; };
        rc.querySelectorAll('[data-r]').forEach(function(bt){
          bt.onclick = function(){
            ri = (ri + parseInt(bt.dataset.r, 10) + rn) % rn; rpinta();
            rp.scrollTo({ left: ri * rp.clientWidth, behavior: 'smooth' });
          };
        });
        var rassenta = function(){ clearTimeout(rt); rt = setTimeout(function(){ ri = Math.round(rp.scrollLeft / Math.max(1, rp.clientWidth)); rpinta(); }, 450); };
        rp.addEventListener('touchend', rassenta, { passive: true });
        rp.addEventListener('pointerup', rassenta);
        if (cta.passar_ms) {
          var rauto = setInterval(function(){
            if (telaAtual !== 'resultado') return clearInterval(rauto);
            ri = (ri + 1) % rn; rpinta();
            rp.scrollTo({ left: ri * rp.clientWidth, behavior: semMovimento() ? 'auto' : 'smooth' });
          }, cta.passar_ms);
          var rpara = function(){ clearInterval(rauto); };
          rp.addEventListener('touchstart', rpara, { passive: true });
          rp.addEventListener('pointerdown', rpara);
          rc.querySelectorAll('[data-r]').forEach(function(bt){ bt.addEventListener('click', rpara); });
        }
      }
    }
    if (pior) {
      tela.querySelector('.pior').innerHTML =
        esc(t('resultado_pior','O que mais pesa: %s.'))
          .replace('%s', '<b>' + esc(pior) + '</b>');
    }

    contar(document.getElementById('conta'), res.score);

    var caixa = tela.querySelector('.escala');
    if (!caixa) return;
    var marca = caixa.querySelector('.marca');
    var tom   = cor((faixasIdioma[res.faixa] || {}).cor, '#7f8a9c');
    var alvo = 2 + (res.score / res.maximo) * 96;
    function andar(){ marca.style.left = alvo + '%'; marca.style.background = tom; }
    function acender(){ caixa.classList.add('chegou'); pilula.classList.add('acesa'); }
    setTimeout(andar, semMovimento() ? 900 : 450);
    setTimeout(acender, semMovimento() ? 950 : 1150);
  }

  // ── Tela de entrada (os mesmos blocos e ícones do quiz no ar) ──────
  var ICONES = {
    star:  '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>',
    lua:   '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>',
    shield:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
  };

  function cor(v, padrao){
    return /^(#[0-9a-f]{3,8}|[a-z]+|rgba?\([\d\s,.%]+\))$/i.test(v || '') ? v : padrao;
  }

  function realcar(txt, c){
    var d = c.destaque || {};
    var est = 'background:' + cor(d.fundo, '#00897b') +
              ';color:' + cor(d.texto, '#ffffff');
    return esc(txt).replace(/==([^=]+)==/g, function(_, t){
      return '<mark style="' + est + '">' + t + '</mark>';
    });
  }

  function alinhar(c){
    var m = { centro:'center', direita:'right', esquerda:'left' };
    return m[c.alinhamento] ? ' style="text-align:' + m[c.alinhamento] + '"' : '';
  }

  var BLOCOS = {
    headline: function(c){
      if (c.headline_linhas && c.headline_linhas.length) {
        return '<h1 class="h-empilhada">' + c.headline_linhas.map(function(l){
          var d = l.destaque;
          var est = d ? 'background:' + cor(d.fundo, '#ffd84d') + ';color:' + cor(d.texto, '#111') : '';
          if (l.cor) est += (est ? ';' : '') + 'color:' + cor(l.cor, '#fff');
          return '<span class="hl' + (d ? ' hl-faixa' : '') + '" data-max="' + (Number(l.max_px) || 64) + '"' +
                 (l.rel ? ' data-rel="' + Number(l.rel) + '"' : '') +
                 (est ? ' style="' + est + '"' : '') + '>' + esc(l.texto) + '</span>';
        }).join('') + '</h1>';
      }
      if (!c.headline) return '';
      var est = c.headline_fonte ? ' style="font-size:' + esc(c.headline_fonte) + '"' : '';
      var al = alinhar(c);
      if (est && al) { est = ' style="font-size:' + esc(c.headline_fonte) + ';' + al.slice(8); }
      return '<h1' + (est || al) + '>' + realcar(c.headline, c).replace(/\n/g, '<br>') + '</h1>';
    },
    subheadline: function(c){
      return c.subheadline
        ? '<p class="apoio"'+alinhar(c)+'>' + esc(c.subheadline) + '</p>' : '';
    },
    badges: function(c){
      var b = (c.badges || []).filter(function(x){ return x && (x.texto || x.text); });
      if (!b.length) return '';
      var itens = b.map(function(x){
        var icone = ICONES[x.icone] || ICONES.star;
        var tom = x.cor || 'var(--lua)';
        return '<div class="selo"><span class="selo-ic" style="color:' + esc(tom) + '">' +
               icone + '</span><span>' + esc(x.texto || x.text) + '</span></div>';
      }).join('<span class="selo-div"></span>');
      return '<div class="selos">' + itens + '</div>';
    },
    imagem: function(c, nome){
      var im = c[nome || 'imagem'] || {};
      if (!im.url) return '';
      if (im.moldura === false) {
        return '<div class="capa-solta"><img src="' + esc(im.url) + '" alt=""' +
               (im.altura_max ? ' style="max-height:' + esc(im.altura_max) + '"' : '') +
               ' loading="eager"></div>';
      }
      var r = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(im.aspecto || '');
      var alto = r ? (parseFloat(r[2]) / parseFloat(r[1]) * 100) : 56.25;
      return '<div class="capa" style="padding-top:' + alto + '%' +
             ';border-radius:' + (im.raio || 12) + 'px">' +
             '<img src="' + esc(im.url) + '" alt="" style="object-position:' +
             esc(im.foco || 'center center') + '" loading="eager"></div>';
    },
    sexo: function(){
      return '<p class="apoio abertura-sexo-tit">' + esc(t('sexo_titulo','Você é homem ou mulher?')) + '</p>' +
             '<div class="opcoes" id="sexo-abertura"></div>';
    },
    topo: function(c){
      return c.topo ? '<p class="topo-marca"><span class="topo-ic">' + ICONES.lua + '</span>' + esc(c.topo) + '</p>' : '';
    },
    checklist: function(c){
      var l = c.checklist || [];
      if (!l.length) return '';
      return '<ul class="checklist' + (c.checklist_estilo === 'ponto' ? ' ponto' : '') + '">' + l.map(function(x){
        return '<li>' + esc(x) + '</li>';
      }).join('') + '</ul>';
    }
  };

  function ajustarLinhas(){
    var h = document.querySelector('h1.h-empilhada');
    if (!h) return;
    var linhas = h.querySelectorAll('.hl');
    linhas.forEach(function(l){ l.style.fontSize = '10px'; });
    var largura = h.clientWidth;
    var faixa = 0;
    function caber(l, max){
      var alvo = largura * (l.classList.contains('hl-faixa') ? 0.96 : 1);
      var t = 24;
      for (var i = 0; i < 3; i++) {
        l.style.fontSize = t + 'px';
        var w = l.getBoundingClientRect().width || 1;
        t = Math.min(max, t * alvo / w);
      }
      t = Math.floor(t * 10) / 10;
      l.style.fontSize = t + 'px';
      l.dataset.ok = '1';
      return t;
    }
    linhas.forEach(function(l){
      if (l.classList.contains('hl-faixa')) faixa = caber(l, Number(l.dataset.max) || 64);
    });
    linhas.forEach(function(l){
      if (l.classList.contains('hl-faixa')) return;
      var max = Number(l.dataset.max) || 64;
      if (faixa && l.dataset.rel) max = Math.min(max, faixa * Number(l.dataset.rel));
      caber(l, max);
    });
  }
  window.addEventListener('resize', ajustarLinhas);
  function ajustarComFonte(){
    ajustarLinhas();
    if (document.fonts) {
      if (document.fonts.load) document.fonts.load('700 100px Fraunces').then(ajustarLinhas, function(){});
      document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', ajustarLinhas);
      if (document.fonts.ready) document.fonts.ready.then(ajustarLinhas);
    }
  }

  function telaAbertura(){
    var c = quiz.schema['intro_' + IDIOMA] || quiz.schema.intro || {};
    if (c.sem_abertura === true) { telaSexo(true); return; }
    emTela('abertura');
    progresso.style.width = '0%';
    var ordem = c.ordem || ['headline','subheadline','badges','imagem','checklist'];

    function montarBloco(nome){
      var montar = BLOCOS[nome] || (/^imagem_/.test(nome) && BLOCOS.imagem);
      return montar ? montar(c, nome) : '';
    }
    var corpo = ordem.filter(function(n){ return n !== 'topo'; }).map(montarBloco).join('');
    if (ordem.indexOf('topo') >= 0) corpo = montarBloco('topo') + '<div class="meio">' + corpo + '</div>';

    var bt = c.botao || {};
    tela.innerHTML =
      '<div class="entrada' + (ordem.indexOf('topo') >= 0 ? ' com-topo' : '') + '">' + corpo +
      (c.rodape ? '<p class="aviso">' + esc(c.rodape) + '</p>' : '') +
      '</div>';

    ajustarComFonte();
    var caixaSexo = document.getElementById('sexo-abertura');
    if (caixaSexo) {
      montarSexo(caixaSexo, null, function(){ telaNome(telaAbertura); });
      return;
    }

    var barra = document.createElement('div');
    barra.className = 'barra-cta';
    barra.innerHTML = '<button class="principal" id="comecar"></button>';
    var botao = barra.querySelector('button');
    botao.textContent = bt.texto || t('abertura_botao','Começar');
    if (bt.cor) botao.style.background = bt.cor;
    if (bt.cor_texto) botao.style.color = bt.cor_texto;
    if (bt.pulsar) {
      botao.classList.add('pulsa');
      if (bt.cor_pulso) botao.style.setProperty('--pulso', bt.cor_pulso);
    }
    tela.appendChild(barra);

    botao.onclick = function(){ telaSexo(); };
  }

  var sexoPrimeira = false;
  function telaSexo(primeira){
    primeira = sexoPrimeira = primeira === true;
    emTela('sexo');
    progresso.style.width = '8%';
    var c = quiz.schema['intro_' + IDIOMA] || quiz.schema.intro || {};
    var topo = primeira && c.primeira_headline_linhas ? '<div style="margin-bottom:22px">' + BLOCOS.headline({ headline_linhas: c.primeira_headline_linhas }) + '</div>' : '';
    tela.innerHTML = topo +
      '<p class="passo-n">' + t('rotulo_inicio','Para começar') + '</p>' +
      '<h2 class="pergunta">' + t('sexo_titulo','Você é homem ou mulher?') + '</h2>' +
      '<p class="apoio">' + t('sexo_apoio','O sono muda bastante entre os dois, e as próximas perguntas se ajustam.') + '</p>' +
      '<div class="opcoes"></div>' +
      (primeira ? '' : '<button class="voltar" type="button">' + t('voltar','← voltar') + '</button>');
    if (!primeira) tela.querySelector('.voltar').onclick = telaAbertura;
    montarSexo(tela.querySelector('.opcoes'), null, function(){ telaNome(function(){ telaSexo(primeira); }); });
    if (topo) ajustarComFonte();
  }

  function montarSexo(caixa, antes, depois){
    var opcoes = sexoOpcoes.length ? sexoOpcoes
      : [{ valor:'f', rotulo:t('sexo_f','Mulher') },
         { valor:'m', rotulo:t('sexo_m','Homem') }];
    if (opcoes.some(function(o){ return o.imagem; })) caixa.className = 'opcoes retratos';
    var avancou = false;
    opcoes.forEach(function(o){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opcao';
      b.innerHTML = '<span class="marca"></span>' +
        (o.imagem ? '<img src="' + esc(o.imagem) + '" alt="' + esc(o.alt || '') +
                    '" width="88" height="88" loading="eager">' : '') +
        '<span></span>';
      b.lastChild.textContent = o.rotulo;
      b.onclick = function(){
        if (avancou) return;
        avancou = true;
        caixa.querySelectorAll('.opcao').forEach(function(x){ x.classList.remove('escolhida'); });
        b.classList.add('escolhida');
        if (antes) antes();
        pessoa.sexo = o.valor;
        setTimeout(depois, 300);
      };
      caixa.appendChild(b);
    });
  }

  var voltarDoNome = null;
  function telaNome(voltar){
    voltar = voltar || voltarDoNome || telaSexo;
    voltarDoNome = voltar;
    emTela('nome');
    progresso.style.width = '16%';
    tela.innerHTML =
      '<p class="passo-n">' + t('rotulo_inicio','Para começar') + '</p>' +
      '<h2 class="pergunta">' + t('nome_titulo','Como você se chama?') + '</h2>' +
      '<p class="apoio">' + t('nome_apoio','Só para eu não te tratar por "você" o teste inteiro.') + '</p>' +
      '<label class="campo"><input id="nome" type="text" autocomplete="given-name" placeholder="' + t('nome_placeholder','Seu primeiro nome') + '"></label>' +
      '<button class="principal" id="seguir" disabled>' + t('nome_botao','Continuar') + '</button>' +
      '<button class="voltar" type="button">' + t('voltar','← voltar') + '</button>';
    var campo = document.getElementById('nome');
    var botao = document.getElementById('seguir');
    campo.value = pessoa.nome;
    function validar(){ botao.disabled = campo.value.trim().length < 2; }
    campo.oninput = validar; validar();
    campo.onkeydown = function(e){ if (e.key === 'Enter' && !botao.disabled) botao.click(); };
    botao.onclick = function(){
      pessoa.nome = campo.value.trim();
      irPara(0);
    };
    tela.querySelector('.voltar').onclick = voltar;
  }

  function tituloTraduzido(codigo){ return titulosFaixa[codigo] || null; }

  function tituloDaFaixa(codigo){
    var frase = faixaFrases[codigo] || {
      grave:       'O seu sono precisa de atenção agora.',
      moderada:    'Já não é só uma noite ruim.',
      subclinica:  'Ainda dá para virar o jogo cedo.',
      sem_insonia: 'O seu sono está em faixa saudável.'
    }[codigo] || 'Resultado calculado.';
    return preencherNome(frase);
  }

  function preencherNome(frase){
    var nome = primeiroNome();
    if (nome) return frase.replace('%s', nome);
    frase = String(frase).replace(/^%s,\s*/, '');
    return frase.charAt(0).toUpperCase() + frase.slice(1);
  }

  // ── A ligação com o construtor ──────────────────────────────────────
  // O quiz chega pronto por postMessage; a cada tecla ele chega de novo e a
  // prévia redesenha A MESMA tela, para a pessoa ver a mudança onde edita.
  function aplicarQuiz(dado){
    quiz = { schema: dado.schema || {}, ddi_padrao: dado.ddi_padrao };
    IDIOMA = dado.idioma || 'pt';
    T = quiz.schema['textos_' + IDIOMA] || {};
    faixaFrases = quiz.schema['faixa_frases_' + IDIOMA] || {};
    sexoOpcoes  = quiz.schema['sexo_opcoes_' + IDIOMA] || [];
    faixas = quiz.schema.faixas || [];
    faixaCorpo   = quiz.schema['faixa_corpo_' + IDIOMA] || {};
    faixaChamada = quiz.schema['faixa_chamada_' + IDIOMA] || {};
    titulosFaixa = {}; faixasIdioma = {};
    (quiz.schema['faixas_' + IDIOMA] || []).forEach(function(x){
      titulosFaixa[x.codigo] = x.titulo;
      faixasIdioma[x.codigo] = x;
    });
    escalas  = quiz.schema['escalas_' + IDIOMA]        || quiz.schema.escalas   || {};
    escalasF = quiz.schema['escalas_' + IDIOMA + '_f'] || quiz.schema.escalas_f || {};
    var tags = quiz.schema.lang_tag || {};
    document.documentElement.lang = tags[IDIOMA] || IDIOMA;
    // Entram as telas de pergunta: escala, escolha e várias escolhas. Nome e
    // telefone são as telas próprias, como no quiz no ar.
    perguntas = (quiz.schema.perguntas || []).filter(function(q){
      return q.tipo === 'scale' || q.tipo === 'escolha' || q.tipo === 'multi';
    });
    if (telaAtual === 'carregando') telaAbertura();
    else redesenhar();
  }

  function redesenhar(){
    if (telaAtual === 'abertura') telaAbertura();
    else if (telaAtual === 'sexo') telaSexo(sexoPrimeira);
    else if (telaAtual === 'nome') telaNome();
    else if (telaAtual === 'contato') montarContato();
    else if (telaAtual === 'resultado') { mostrarResultado(calcular()); selarPrevia(); }
    else if (telaAtual.indexOf('pergunta_') === 0) {
      var n = parseInt(telaAtual.slice(9), 10) - 1;
      irPara(Math.max(0, Math.min(n, perguntas.length)));
    }
  }

  // O construtor pede a tela da página selecionada: entrada, o id de uma
  // pergunta, ou os tipos de contato (que são telas próprias).
  function irTela(id){
    if (!quiz) return;
    if (id === 'entrada') { telaAbertura(); return; }
    var q = (quiz.schema.perguntas || []).filter(function(x){ return x.id === id; })[0];
    if (!q) { telaAbertura(); return; }
    if (q.tipo === 'contact_name') { telaNome(); return; }
    if (q.tipo === 'contact_phone') { montarContato(); return; }
    var i = perguntas.indexOf(q);
    if (i >= 0) irPara(i);
  }

  window.addEventListener('message', function(ev){
    if (ev.origin !== window.location.origin) return;
    var m = ev.data || {};
    if (m.tipo === 'quiz' && m.quiz && m.quiz.schema) aplicarQuiz(m.quiz);
    else if (m.tipo === 'ir' && quiz) irTela(m.tela);
  });

  tela.innerHTML = '<p class="previa-vazia">A prévia abre junto com o quiz…</p>';
})();
