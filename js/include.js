
document.addEventListener("DOMContentLoaded", async function () {

    const BASE_PATH = (() => {
        if (window.location.hostname.endsWith("github.io")) {
            const pathParts = window.location.pathname.split("/").filter(Boolean);
            return pathParts.length ? "/" + pathParts[0] : "";
        }

        return "";
    })();

    function resolvePath(path) {

        if (/^(https?:)?\/\//i.test(path) || path.startsWith("data:") || path.startsWith("#")) {
            return path;
        }

        return BASE_PATH + "/" + path.replace(/^\/+/, "");
    }

    const components = document.querySelectorAll("[data-include]");

    async function loadHTML(element) {

        const file = resolvePath(element.getAttribute("data-include"));

        try {

            const response = await fetch(file);

            if (!response.ok) {
                throw new Error("Component not found: " + file);
            }

            const html = await response.text();

            if (file.endsWith("/css.html")) {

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

                        const style = asset.cloneNode(true);
                        document.head.appendChild(style);

                    }

                }

            } else if (file.endsWith("/script.html")) {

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

            }

            console.log("Loaded:", file);

        } catch (error) {

            console.error("Include Error:", file, error);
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
