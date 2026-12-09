
// ==========================================
// JOBMAPS ENCONTRE — PREMIUM ANIMATIONS
// ==========================================

(() => {
    "use strict";

    document.addEventListener("DOMContentLoaded", () => {

        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        const desktop = window.matchMedia(
            "(hover: hover) and (pointer: fine)"
        ).matches;

        // ==================================
        // ESTILOS DAS ANIMAÇÕES
        // ==================================

        const style = document.createElement("style");

        style.textContent = `
            #jm-loader {
                position: fixed;
                inset: 0;
                z-index: 99999;
                background: #0F3D3A;
                color: #F5DABF;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                transition: transform .9s cubic-bezier(.77,0,.18,1);
            }

            #jm-loader.finished {
                transform: translateY(-100%);
                pointer-events: none;
            }

            .jm-loader-logo {
                font-size: clamp(55px, 10vw, 120px);
                font-weight: 900;
                letter-spacing: -.09em;
                animation: jmLogo 1s ease both;
            }

            .jm-loader-logo span {
                color: #C4A46B;
            }

            .jm-loader-text {
                font-size: 12px;
                letter-spacing: 5px;
                text-transform: uppercase;
                margin-top: 20px;
            }

            .jm-loading-track {
                width: 220px;
                height: 2px;
                background: #ffffff25;
                margin-top: 35px;
                overflow: hidden;
            }

            .jm-loading-fill {
                width: 100%;
                height: 100%;
                background: #C4A46B;
                transform-origin: left;
                animation: jmLoading 1.4s ease both;
            }

            @keyframes jmLogo {
                from {
                    opacity: 0;
                    transform: translateY(40px);
                    filter: blur(15px);
                }

                to {
                    opacity: 1;
                    transform: translateY(0);
                    filter: blur(0);
                }
            }

            @keyframes jmLoading {
                from { transform: scaleX(0); }
                to { transform: scaleX(1); }
            }

            #jm-progress {
                position: fixed;
                top: 0;
                left: 0;
                width: 0;
                height: 4px;
                background: #C4A46B;
                z-index: 9999;
                pointer-events: none;
            }

            .jm-reveal {
                opacity: 0;
                translate: 0 45px;
                transition:
                    opacity .8s ease,
                    translate .8s cubic-bezier(.22,1,.36,1);
            }

            .jm-reveal.jm-visible,
            .jm-reveal:focus-within {
                opacity: 1;
                translate: 0 0;
            }

            header.jm-scrolled {
                box-shadow: 0 8px 35px #00000015;
            }

            nav a.jm-active {
                color: #6C151E;
                font-weight: bold;
            }

            .jm-particle {
                position: absolute;
                border-radius: 50%;
                pointer-events: none;
                animation: jmParticle 7s ease-in-out infinite;
            }

            @keyframes jmParticle {
                0%, 100% {
                    translate: 0 0;
                    opacity: .25;
                }

                50% {
                    translate: 15px -35px;
                    opacity: .85;
                }
            }

            .jm-back-top {
                position: fixed;
                bottom: 85px;
                right: 25px;
                width: 48px;
                height: 48px;
                padding: 0;
                z-index: 900;
                font-size: 22px;
                opacity: 0;
                visibility: hidden;
                transition: opacity .4s, visibility .4s;
            }

            .jm-back-top.jm-show {
                opacity: 1;
                visibility: visible;
            }

            .jm-ripple {
                position: absolute;
                border-radius: 50%;
                background: #ffffff45;
                pointer-events: none;
                transform: scale(0);
                animation: jmRipple .65s ease-out forwards;
            }

            @keyframes jmRipple {
                to {
                    transform: scale(1);
                    opacity: 0;
                }
            }

            @media (prefers-reduced-motion: reduce) {
                .jm-reveal {
                    opacity: 1;
                    translate: none;
                }
            }
        `;

        document.head.appendChild(style);

        // ==================================
        // ABERTURA CINEMATOGRÁFICA
        // ==================================

        if (!reducedMotion) {

            const loader = document.createElement("div");

            loader.id = "jm-loader";
            loader.setAttribute("aria-hidden", "true");

            loader.innerHTML = `
                <div class="jm-loader-logo">
                    jobmaps<span>.</span>
                </div>

                <div class="jm-loader-text">
                    Seu futuro começa perto
                </div>

                <div class="jm-loading-track">
                    <div class="jm-loading-fill"></div>
                </div>
            `;

            document.body.appendChild(loader);

            const previousOverflow = document.body.style.overflow;

            document.body.style.overflow = "hidden";

            setTimeout(() => {

                loader.classList.add("finished");

                document.body.style.overflow = previousOverflow;

                setTimeout(() => {
                    loader.remove();
                }, 1000);

            }, 1500);
        }

        // ==================================
        // BARRA DE PROGRESSO
        // ==================================

        const progress = document.createElement("div");

        progress.id = "jm-progress";
        progress.setAttribute("aria-hidden", "true");

        document.body.appendChild(progress);

        const header = document.querySelector("header");

        // ==================================
        // BOTÃO VOLTAR AO TOPO
        // ==================================

        const backTop = document.createElement("button");

        backTop.className = "jm-back-top";
        backTop.textContent = "↑";
        backTop.setAttribute("aria-label", "Voltar ao topo");

        document.body.appendChild(backTop);

        backTop.addEventListener("click", () => {

            window.scrollTo({
                top: 0,
                behavior: reducedMotion ? "instant" : "smooth"
            });

        });

        function updateScroll() {

            const scrollTop = window.scrollY;

            const height =
                document.documentElement.scrollHeight -
                window.innerHeight;

            const percentage = height > 0
                ? (scrollTop / height) * 100
                : 0;

            progress.style.width = `${percentage}%`;

            header?.classList.toggle(
                "jm-scrolled",
                scrollTop > 50
            );

            backTop.classList.toggle(
                "jm-show",
                scrollTop > 600
            );
        }

        window.addEventListener(
            "scroll",
            updateScroll,
            { passive: true }
        );

        window.addEventListener("resize", updateScroll);

        updateScroll();

        // ==================================
        // ANIMAÇÕES DURANTE A ROLAGEM
        // ==================================

        if (!reducedMotion && "IntersectionObserver" in window) {

            const revealObserver = new IntersectionObserver(
                entries => {

                    entries.forEach(entry => {

                        if (entry.isIntersecting) {

                            entry.target.classList.add("jm-visible");

                            revealObserver.unobserve(entry.target);
                        }

                    });

                },
                { threshold: 0.08 }
            );

            const revealSelector = `
                main > section:not(.hero) > small,
                main > section:not(.hero) > p,
                .filters,
                .tile
            `;

            function registerReveals() {

                document.querySelectorAll(revealSelector)
                    .forEach(element => {

                        if (element.classList.contains("jm-reveal")) {
                            return;
                        }

                        element.classList.add("jm-reveal");

                        revealObserver.observe(element);
                    });
            }

            registerReveals();

            // Detecta novos cards carregados pelo sistema.

            const dynamicObserver = new MutationObserver(() => {
                registerReveals();
                updateScroll();
            });

            ["list", "freelist", "modules", "dashboard"].forEach(id => {

                const element = document.getElementById(id);

                if (element) {

                    dynamicObserver.observe(element, {
                        childList: true,
                        subtree: true
                    });
                }
            });
        }

        // ==================================
        // MENU COM SEÇÃO ATIVA
        // ==================================

        const sections = document.querySelectorAll("main > section");
        const navLinks = document.querySelectorAll("nav a");

        function updateMenu() {

            let current = "home";

            sections.forEach(section => {

                if (window.scrollY >= section.offsetTop - 180) {
                    current = section.id;
                }

            });

            navLinks.forEach(link => {

                const active =
                    link.getAttribute("href") === "#" + current;

                link.classList.toggle("jm-active", active);

                if (active) {
                    link.setAttribute("aria-current", "location");
                } else {
                    link.removeAttribute("aria-current");
                }
            });
        }

        window.addEventListener(
            "scroll",
            updateMenu,
            { passive: true }
        );

        updateMenu();

        // ==================================
        // PARTÍCULAS FLUTUANTES
        // ==================================

        const art = document.querySelector(".art");

        if (art && !reducedMotion) {

            const colors = [
                "#0F3D3A",
                "#6C151E",
                "#C4A46B"
            ];

            for (let i = 0; i < 22; i++) {

                const particle = document.createElement("div");

                particle.className = "jm-particle";

                const size = Math.random() * 7 + 3;

                particle.style.width = `${size}px`;
                particle.style.height = `${size}px`;

                particle.style.left = `${Math.random() * 100}%`;
                particle.style.top = `${Math.random() * 100}%`;

                particle.style.background =
                    colors[i % colors.length];

                particle.style.animationDelay =
                    `${Math.random() * -7}s`;

                art.appendChild(particle);
            }
        }

        // ==================================
        // PARALLAX ACOMPANHANDO O MOUSE
        // ==================================

        const hero = document.querySelector(".hero");

        if (hero && art && desktop && !reducedMotion) {

            art.style.transition = "translate .25s ease";

            hero.addEventListener("pointermove", event => {

                const rect = hero.getBoundingClientRect();

                const x =
                    (event.clientX - rect.left) / rect.width - .5;

                const y =
                    (event.clientY - rect.top) / rect.height - .5;

                art.style.translate = `${x * 40}px ${y * 40}px`;

            });

            hero.addEventListener("pointerleave", () => {

                art.style.translate = "0 0";

            });
        }

        // ==================================
        // CARDS COM EFEITO 3D
        // ==================================

        if (desktop && !reducedMotion) {

            let activeCard = null;

            document.addEventListener("pointermove", event => {

                const card = event.target.closest(".tile");

                if (activeCard && activeCard !== card) {
                    activeCard.style.transform = "";
                }

                activeCard = card;

                if (!card) return;

                const rect = card.getBoundingClientRect();

                const x =
                    (event.clientX - rect.left) / rect.width - .5;

                const y =
                    (event.clientY - rect.top) / rect.height - .5;

                card.style.transform = `
                    perspective(1000px)
                    rotateX(${-y * 8}deg)
                    rotateY(${x * 8}deg)
                    translateY(-5px)
                `;

            });

            document.addEventListener("pointerout", event => {

                const card = event.target.closest(".tile");

                if (card && !card.contains(event.relatedTarget)) {

                    card.style.transform = "";

                    if (activeCard === card) {
                        activeCard = null;
                    }
                }
            });
        }

        // ==================================
        // BOTÕES MAGNÉTICOS
        // ==================================

        if (desktop && !reducedMotion) {

            document.querySelectorAll(
                ".hero .btn, #account"
            ).forEach(button => {

                button.addEventListener("pointermove", event => {

                    const rect = button.getBoundingClientRect();

                    const x =
                        event.clientX - rect.left - rect.width / 2;

                    const y =
                        event.clientY - rect.top - rect.height / 2;

                    button.style.transform =
                        `translate(${x * .15}px, ${y * .2}px)`;

                });

                button.addEventListener("pointerleave", () => {

                    button.style.transform = "";

                });
            });
        }

        // ==================================
        // EFEITO DE ONDA NOS BOTÕES
        // ==================================

        if (!reducedMotion) {

            document.addEventListener("click", event => {

                const button = event.target.closest("button, .btn");

                if (!button || button.closest(".leaflet-container")) {
                    return;
                }

                const rect = button.getBoundingClientRect();

                const ripple = document.createElement("span");

                const size = Math.max(rect.width, rect.height) * 2;

                ripple.className = "jm-ripple";
                ripple.setAttribute("aria-hidden", "true");

                ripple.style.width = `${size}px`;
                ripple.style.height = `${size}px`;

                ripple.style.left =
                    `${event.clientX - rect.left - size / 2}px`;

                ripple.style.top =
                    `${event.clientY - rect.top - size / 2}px`;

                button.appendChild(ripple);

                setTimeout(() => ripple.remove(), 650);

            });
        }

        console.log("JobMaps Premium Animations: ativadas.");

    });

})();
