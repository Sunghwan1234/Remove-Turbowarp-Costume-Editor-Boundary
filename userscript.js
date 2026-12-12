
(() => {
    const install = () => {
        if (typeof paper === "undefined" || !paper.project) {
            return false;
        }

        // ==========================================
        // 1. Remove the outer canvas clipping region
        // ==========================================

        const canvasProto = CanvasRenderingContext2D.prototype;

        if (!canvasProto.__twOriginalClip) {
            const paths = new WeakMap();

            canvasProto.__twOriginalClip = canvasProto.clip;
            canvasProto.__twOriginalRect = canvasProto.rect;
            canvasProto.__twOriginalBeginPath = canvasProto.beginPath;

            canvasProto.beginPath = function (...args) {
                if (this.canvas?.id === "paper-view-0") {
                    paths.set(this, []);
                }

                return canvasProto.__twOriginalBeginPath.apply(this, args);
            };

            canvasProto.rect = function (...args) {
                if (this.canvas?.id === "paper-view-0") {
                    const commands = paths.get(this) || [];
                    commands.push(args);
                    paths.set(this, commands);
                }

                return canvasProto.__twOriginalRect.apply(this, args);
            };

            canvasProto.clip = function (...args) {
                const commands = paths.get(this) || [];

                const isOuterBoundary = commands.some(
                    ([x, y, w, h]) =>
                        x === -720 &&
                        y === -540 &&
                        w === 1440 &&
                        h === 1080
                );

                if (
                    this.canvas?.id === "paper-view-0" &&
                    isOuterBoundary
                ) {
                    return;
                }

                return canvasProto.__twOriginalClip.apply(this, args);
            };
        }

        // ==========================================
        // 2. Extend Paper.js project hit testing
        // ==========================================

        const project = paper.project;
        const projectProto = Object.getPrototypeOf(project);

        if (!projectProto.__twOriginalHitTestAll) {
            projectProto.__twOriginalHitTestAll =
                projectProto.hitTestAll;

            projectProto.hitTestAll = function (point, options) {
                const hits =
                    projectProto.__twOriginalHitTestAll.call(
                        this,
                        point,
                        options
                    );

                // Preserve normal Paper.js behavior whenever possible.
                if (hits.length) {
                    return hits;
                }

                // Supplement the failed project-wide hit test.
                for (
                    let i = this.layers.length - 1;
                    i >= 0;
                    i--
                ) {
                    const items = this.layers[i].getItems({
                        match: item =>
                            item.visible && !item.locked
                    });

                    // Search from topmost to bottommost.
                    for (
                        let j = items.length - 1;
                        j >= 0;
                        j--
                    ) {
                        const hit = items[j].hitTest(
                            point,
                            options
                        );

                        if (hit) {
                            return [hit];
                        }
                    }
                }

                return hits;
            };
        }

        console.log(
            "[TurboWarp] Extended costume bounds and selection installed."
        );

        return true;
    };

    // Wait for the Paper.js editor to initialize.
    if (!install()) {
        const timer = setInterval(() => {
            if (install()) {
                clearInterval(timer);
            }
        }, 250);
    }
})();
