/**
 * @file MZLINK - Hero cinematografico.
 * Requer GSAP 3.12.5. O ScrollTrigger e opcional (sem ele nao ha parallax).
 */
(function () {
  'use strict';

  /**
   * Abertura: barras de cinema, selo, titulo, linha, subtitulo e botao.
   * @param {function(string): (Element|Element[])} q Seletor limitado ao Hero.
   * @returns {gsap.core.Timeline}
   */
  function playIntro(q) {
    return gsap.timeline({ defaults: { ease: 'expo.out' } })
      .fromTo(q('.mz-hero__bar'), { scaleY: 1 }, { scaleY: 0, duration: 1.5, ease: 'expo.inOut' }, 0)
      .from(q('.mz-hero__badge'), { autoAlpha: 0, y: 18, duration: 0.9 }, 0.8)
      .from(q('.mz-hero__word'), { yPercent: 115, autoAlpha: 0, duration: 1.2, stagger: 0.085 }, 0.9)
      .from(q('.mz-hero__rule'), { scaleX: 0, duration: 0.9 }, '-=0.8')
      .from(q('.mz-hero__subtitle'), { y: 24, autoAlpha: 0, duration: 1 }, '-=0.7')
      .from(q('.mz-hero__actions'), { y: 24, autoAlpha: 0, duration: 1 }, '-=0.75');
  }

  /**
   * Ken Burns: zoom e deslocamento lentos, em ciclo continuo.
   * @param {Element} image Imagem de fundo.
   * @returns {gsap.core.Tween}
   */
  function startKenBurns(image) {
    return gsap.fromTo(image,
      { scale: 1.04, xPercent: 0, yPercent: 0 },
      { scale: 1.16, xPercent: -1.5, yPercent: -1, duration: 22, ease: 'sine.inOut', repeat: -1, yoyo: true });
  }

  /**
   * Parallax ligado ao scroll: o texto sobe e desvanece, o fundo desce devagar.
   * @param {Element} hero Seccao principal.
   * @param {function(string): (Element|Element[])} q Seletor limitado ao Hero.
   * @param {boolean} isDesktop Intensidade maior em ecras grandes.
   */
  function addParallax(hero, q, isDesktop) {
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 }
    })
      .to(q('.mz-hero__content'), { y: isDesktop ? -120 : -50, autoAlpha: 0.15 }, 0)
      .to(q('.mz-hero__media'), { yPercent: isDesktop ? 14 : 8 }, 0);
  }

  /**
   * Inicializa o Hero e respeita a preferencia de movimento reduzido.
   */
  function initHero() {
    const hero = document.querySelector('.mz-hero');
    if (!hero || !window.gsap) return; // sem GSAP o conteudo continua visivel

    const q = (selector) => Array.from(hero.querySelectorAll(selector));
    const hasScroll = Boolean(window.ScrollTrigger);
    if (hasScroll) gsap.registerPlugin(ScrollTrigger);

    gsap.matchMedia().add({
      motion: '(prefers-reduced-motion: no-preference)',
      desktop: '(min-width: 769px)',
      mobile: '(max-width: 768px)'
    }, (context) => {
      const { motion, desktop } = context.conditions;
      if (!motion) return;

      playIntro(q);
      const kenBurns = startKenBurns(hero.querySelector('.mz-hero__image'));
      if (hasScroll) addParallax(hero, q, desktop);

      // Poupa bateria: pausa o zoom quando o Hero sai do ecra
      if (!('IntersectionObserver' in window)) return;
      const observer = new IntersectionObserver(([entry]) => kenBurns.paused(!entry.isIntersecting));
      observer.observe(hero);
      return () => observer.disconnect();
    });
  }

  initHero();
})();
