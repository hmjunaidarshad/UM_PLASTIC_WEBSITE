
document.addEventListener("DOMContentLoaded", async function () {

    const BASE_PATH = (() => {
        const hostname = window.location.hostname;
        const pathname = window.location.pathname;

        if (hostname.endsWith("github.io")) {
            const parts = pathname.split("/").filter(Boolean);
            return parts.length ? "/" + parts[0] : "";
        }

        const isLocal = [
            "localhost",
            "127.0.0.1"
        ].includes(hostname) || hostname.endsWith(".local");

        if (isLocal) {
            return "";
        }

        return "";
    })();

    const loadedAssets = new Set();

    function resolvePath(path, base = BASE_PATH) {

        if (!path) return "";

        if (
            /^(https?:)?\/\//i.test(path) ||
            /^(data:|blob:|#|mailto:|tel:)/i.test(path)
        ) {
            return path;
        }

        return base + "/" + path.replace(/^\/+/, "");
    }

    function getAssetUrl(path) {
        return new URL(resolvePath(path), window.location.origin).href;
    }

    function loadCSS(asset) {

        if (asset.tagName === "STYLE") {
            document.head.appendChild(asset.cloneNode(true));
            return Promise.resolve();
        }

        const href = getAssetUrl(asset.getAttribute("href"));

        if (loadedAssets.has(href)) {
            return Promise.resolve();
        }

        loadedAssets.add(href);

        return new Promise((resolve, reject) => {

            const link = document.createElement("link");

            link.rel = "stylesheet";
            link.href = href;

            link.onload = resolve;

            link.onerror = () => {
                loadedAssets.delete(href);
                reject(new Error("CSS failed: " + href));
            };

            document.head.appendChild(link);

        });

    }

    function loadScript(oldScript) {

        const script = document.createElement("script");

        Array.from(oldScript.attributes).forEach(attribute => {
            script.setAttribute(attribute.name, attribute.value);
        });

        if (oldScript.src) {

            const src = getAssetUrl(oldScript.getAttribute("src"));

            if (loadedAssets.has(src)) {
                return Promise.resolve();
            }

            loadedAssets.add(src);

            script.src = src;

            return new Promise((resolve, reject) => {

                script.onload = resolve;

                script.onerror = () => {
                    loadedAssets.delete(src);
                    reject(new Error("JS failed: " + src));
                };

                document.body.appendChild(script);

            });

        }

        script.textContent = oldScript.textContent;
        document.body.appendChild(script);

        return Promise.resolve();

    }

    async function loadHTML(element) {

        const file = resolvePath(
            element.getAttribute("data-include")
        );

        try {

            const response = await fetch(file);

            if (!response.ok) {
                throw new Error(
                    `Component not found (${response.status}): ${file}`
                );
            }

            const html = await response.text();

            if (file.endsWith("/css.html")) {

                const doc = new DOMParser().parseFromString(
                    html,
                    "text/html"
                );

                for (const asset of doc.querySelectorAll(
                    'link[rel="stylesheet"], style'
                )) {
                    await loadCSS(asset);
                }

            } else if (file.endsWith("/script.html")) {

                const doc = new DOMParser().parseFromString(
                    html,
                    "text/html"
                );

                for (const script of doc.querySelectorAll("script")) {
                    await loadScript(script);
                }

            } else {

                element.innerHTML = html;

            }

            console.log("Loaded:", file);

        } catch (error) {

            console.error("Include Error:", file, error);
            throw error;

        }

    }

    const components = Array.from(
        document.querySelectorAll("[data-include]")
    );

    const cssComponent = components.find(element =>
        element.getAttribute("data-include").endsWith("/css.html")
    );

    const jsComponent = components.find(element =>
        element.getAttribute("data-include").endsWith("/script.html")
    );

    const htmlComponents = components.filter(element => {

        const file = element.getAttribute("data-include");

        return !file.endsWith("/css.html") &&
            !file.endsWith("/script.html");

    });

    const preloader = document.querySelector(".preloader");

    try {

        if (cssComponent) {
            await loadHTML(cssComponent);
        }

        await Promise.all(
            htmlComponents.map(loadHTML)
        );

        if (jsComponent) {
            await loadHTML(jsComponent);
        }

        document.dispatchEvent(
            new Event("componentsLoaded")
        );

        document.documentElement.classList.remove(
            "components-loading"
        );

        console.log("All components initialized successfully");

    } catch (error) {

        console.error("Page initialization failed:", error);

        document.documentElement.classList.remove(
            "components-loading"
        );

    } finally {

        if (preloader) {
            preloader.classList.add("preloader-deactivate");
        }

    }

});


document.addEventListener("componentsLoaded", function () {

    const currentPath = window.location.pathname
        .replace(/\/+$/, "") || "/";

    document.querySelectorAll(
        ".navbar-nav .nav-link"
    ).forEach(link => {

        const linkPath = new URL(
            link.href,
            window.location.origin
        ).pathname.replace(/\/+$/, "") || "/";

        link.classList.toggle(
            "active",
            currentPath === linkPath
        );

    });

});
