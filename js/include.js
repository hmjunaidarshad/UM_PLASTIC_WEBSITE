
document.addEventListener("DOMContentLoaded", async function () {

    const components = document.querySelectorAll("[data-include]");

    await Promise.all(
        Array.from(components).map(async function (element) {

            const file = element.getAttribute("data-include");

            try {
                const response = await fetch(file);

                if (!response.ok) {
                    throw new Error("Component not found: " + file);
                }

                element.innerHTML = await response.text();

            } catch (error) {
                console.error(error);
            }

        })
    );

    document.dispatchEvent(new Event("componentsLoaded"));

});
