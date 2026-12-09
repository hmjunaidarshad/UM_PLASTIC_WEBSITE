
const BASE_PATH = (() => {
    if (window.location.hostname.endsWith("github.io")) {
        const pathParts = window.location.pathname.split("/").filter(Boolean);

        if (pathParts.length && !pathParts[0].includes(".")) {
            return "/" + pathParts[0];
        }
    }

    return "";
})();

function resolvePath(path) {
    if (!path) return path;

    path = path.trim();

    if (
        /^(https?:)?\/\//i.test(path) ||
        /^(data:|blob:|mailto:|tel:|javascript:|#)/i.test(path)
    ) {
        return path;
    }

    if (path.startsWith("/")) {
        return BASE_PATH + path;
    }

    return path;
}

function fixCssUrls(css) {
    return css.replace(
        /url\(\s*(['"]?)(\/(?!\/)[^'")]+)\1\s*\)/gi,
        function (match, quote, path) {
            return "url(" + quote + resolvePath(path) + quote + ")";
        }
    );
}

function fixAssetPaths(container) {

    container.querySelectorAll(
        "img[src], source[src], video[src], audio[src], iframe[src], script[src], link[href], a[href], object[data]"
    ).forEach(element => {

        const attributes = ["src", "href", "data"];

        attributes.forEach(attribute => {

            if (!element.hasAttribute(attribute)) return;

            const value = element.getAttribute(attribute);

            if (value && value.startsWith("/") && !value.startsWith("//")) {
                element.setAttribute(attribute, resolvePath(value));
            }

        });

    });

    container.querySelectorAll("[srcset]").forEach(element => {

        const srcset = element.getAttribute("srcset");

        if (srcset) {
            element.setAttribute(
                "srcset",
                srcset.replace(
                    /(^|,\s*)(\/(?!\/)[^\s,]+)/g,
                    (match, separator, path) => separator + resolvePath(path)
                )
            );
        }

    });

    container.querySelectorAll("[style]").forEach(element => {
        element.setAttribute(
            "style",
            fixCssUrls(element.getAttribute("style"))
        );
    });

    container.querySelectorAll("style").forEach(element => {
        element.textContent = fixCssUrls(element.textContent);
    });
}

document.addEventListener("DOMContentLoaded", async function () {

    const components = document.querySelectorAll("[data-include]");

    async function loadHTML(element) {

        const originalFile = element.getAttribute("data-include");
        const file = resolvePath(originalFile);

        try {

            const response = await fetch(file);

            if (!response.ok) {
                throw new Error("Component not found: " + file);
            }

            const html = await response.text();

            if (originalFile.endsWith("/css.html")) {

                const doc = new DOMParser().parseFromString(html, "text/html");

                const assets = [
                    ...doc.querySelectorAll('link[rel="stylesheet"], style')
                ];

                for (const asset of assets) {

                    if (asset.tagName === "LINK") {

                        const link = document.createElement("link");

                        link.rel = "stylesheet";
                        link.href = resolvePath(asset.getAttribute("href"));

                        await new Promise((resolve, reject) => {

                            link.onload = resolve;

                            link.onerror = () => reject(
                                new Error("CSS failed: " + link.href)
                            );

                            document.head.appendChild(link);

                        });

                    } else {

                        const style = document.createElement("style");

                        style.textContent = fixCssUrls(asset.textContent);

                        document.head.appendChild(style);

                    }

                }

            } else if (originalFile.endsWith("/script.html")) {

                const doc = new DOMParser().parseFromString(html, "text/html");
                const scripts = doc.querySelectorAll("script");

                for (const oldScript of scripts) {

                    const script = document.createElement("script");

                    Array.from(oldScript.attributes).forEach(attribute => {
                        script.setAttribute(attribute.name, attribute.value);
                    });

                    if (oldScript.src) {

                        script.src = resolvePath(oldScript.getAttribute("src"));

                        await new Promise((resolve, reject) => {

                            script.onload = resolve;

                            script.onerror = () => reject(
                                new Error("JS failed: " + script.src)
                            );

                            document.body.appendChild(script);

                        });

                    } else {

                        script.textContent = oldScript.textContent;
                        document.body.appendChild(script);

                    }

                }

            } else {

                element.innerHTML = html;

                fixAssetPaths(element);

            }

            console.log("Loaded:", originalFile);

        } catch (error) {

            console.error("Include Error:", originalFile, error);

            throw error;

        }

    }

    const htmlComponents = Array.from(components).filter(element => {

        const file = element.getAttribute("data-include");

        return !file.endsWith("/css.html") &&
            !file.endsWith("/script.html");

    });

    const cssComponent = Array.from(components).find(element =>
        element.getAttribute("data-include").endsWith("/css.html")
    );

    const jsComponent = Array.from(components).find(element =>
        element.getAttribute("data-include").endsWith("/script.html")
    );

    try {

        if (cssComponent) {
            await loadHTML(cssComponent);
        }

        await Promise.all(htmlComponents.map(loadHTML));

        fixAssetPaths(document);

        if (jsComponent) {
            await loadHTML(jsComponent);
        }

        document.dispatchEvent(new Event("componentsLoaded"));

        await new Promise(resolve => setTimeout(resolve, 1000));

        const preloader = document.querySelector(".preloader");

        if (preloader) {
            preloader.classList.add("preloader-deactivate");
        }

        document.documentElement.classList.remove("components-loading");

        console.log("All components initialized successfully");

    } catch (error) {

        console.error("Page initialization failed:", error);

        document.documentElement.classList.remove("components-loading");

        const preloader = document.querySelector(".preloader");

        if (preloader) {
            preloader.classList.add("preloader-deactivate");
        }

    }

});

document.addEventListener("componentsLoaded", function () {

    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';

    document.querySelectorAll('.navbar-nav .nav-link').forEach(link => {

        const linkPath = new URL(link.href).pathname.replace(/\/+$/, '') || '/';

        link.classList.toggle('active', currentPath === linkPath);

    });

});
