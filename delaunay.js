/**
 * Delaunay triangulation implementation using Bowyer-Watson algorithm
 */

class Point {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }

    equals(other) {
        return this.x === other.x && this.y === other.y;
    }

    distance(other) {
        const dx = this.x - other.x;
        const dy = this.y - other.y;
        return Math.sqrt(dx * dx + dy * dy);
    }
}

class Edge {
    constructor(p1, p2) {
        this.p1 = p1;
        this.p2 = p2;
    }

    equals(other) {
        return (this.p1.equals(other.p1) && this.p2.equals(other.p2)) ||
               (this.p1.equals(other.p2) && this.p2.equals(other.p1));
    }
}

class Triangle {
    constructor(p1, p2, p3) {
        this.p1 = p1;
        this.p2 = p2;
        this.p3 = p3;
        this.calculateCircumcircle();
    }

    calculateCircumcircle() {
        const ax = this.p1.x;
        const ay = this.p1.y;
        const bx = this.p2.x;
        const by = this.p2.y;
        const cx = this.p3.x;
        const cy = this.p3.y;

        const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));

        if (Math.abs(d) < 1e-10) {
            // Degenerate triangle
            this.circumcenter = new Point(
                (ax + bx + cx) / 3,
                (ay + by + cy) / 3
            );
            this.circumradiusSquared = Infinity;
            return;
        }

        const ux = ((ax * ax + ay * ay) * (by - cy) +
                    (bx * bx + by * by) * (cy - ay) +
                    (cx * cx + cy * cy) * (ay - by)) / d;

        const uy = ((ax * ax + ay * ay) * (cx - bx) +
                    (bx * bx + by * by) * (ax - cx) +
                    (cx * cx + cy * cy) * (bx - ax)) / d;

        this.circumcenter = new Point(ux, uy);

        const dx = ax - ux;
        const dy = ay - uy;
        this.circumradiusSquared = dx * dx + dy * dy;
    }

    inCircumcircle(point) {
        const dx = point.x - this.circumcenter.x;
        const dy = point.y - this.circumcenter.y;
        const distSquared = dx * dx + dy * dy;
        return distSquared < this.circumradiusSquared - 1e-10;
    }

    sharesVertexWith(other) {
        return this.p1.equals(other.p1) || this.p1.equals(other.p2) || this.p1.equals(other.p3) ||
               this.p2.equals(other.p1) || this.p2.equals(other.p2) || this.p2.equals(other.p3) ||
               this.p3.equals(other.p1) || this.p3.equals(other.p2) || this.p3.equals(other.p3);
    }

    getCentroid() {
        return new Point(
            (this.p1.x + this.p2.x + this.p3.x) / 3,
            (this.p1.y + this.p2.y + this.p3.y) / 3
        );
    }

    getEdges() {
        return [
            new Edge(this.p1, this.p2),
            new Edge(this.p2, this.p3),
            new Edge(this.p3, this.p1)
        ];
    }
}

class Delaunay {
    constructor(points) {
        this.points = points;
        this.triangles = [];
        this.triangulate();
    }

    triangulate() {
        if (this.points.length < 3) {
            return;
        }

        // Find bounding triangle
        let minX = this.points[0].x;
        let minY = this.points[0].y;
        let maxX = minX;
        let maxY = minY;

        for (const point of this.points) {
            minX = Math.min(minX, point.x);
            minY = Math.min(minY, point.y);
            maxX = Math.max(maxX, point.x);
            maxY = Math.max(maxY, point.y);
        }

        const dx = maxX - minX;
        const dy = maxY - minY;
        const deltaMax = Math.max(dx, dy);
        const midx = (minX + maxX) / 2;
        const midy = (minY + maxY) / 2;

        // Create super triangle
        const p1 = new Point(midx - 20 * deltaMax, midy - deltaMax);
        const p2 = new Point(midx, midy + 20 * deltaMax);
        const p3 = new Point(midx + 20 * deltaMax, midy - deltaMax);

        this.triangles = [new Triangle(p1, p2, p3)];

        // Add each point
        for (const point of this.points) {
            const badTriangles = [];

            // Find all triangles whose circumcircle contains the point
            for (const triangle of this.triangles) {
                if (triangle.inCircumcircle(point)) {
                    badTriangles.push(triangle);
                }
            }

            // Find the boundary of the polygonal hole
            const polygon = [];

            for (const triangle of badTriangles) {
                const edges = triangle.getEdges();

                for (const edge of edges) {
                    let isShared = false;

                    for (const otherTriangle of badTriangles) {
                        if (triangle === otherTriangle) continue;

                        const otherEdges = otherTriangle.getEdges();
                        for (const otherEdge of otherEdges) {
                            if (edge.equals(otherEdge)) {
                                isShared = true;
                                break;
                            }
                        }
                        if (isShared) break;
                    }

                    if (!isShared) {
                        polygon.push(edge);
                    }
                }
            }

            // Remove bad triangles
            this.triangles = this.triangles.filter(t => !badTriangles.includes(t));

            // Re-triangulate the polygonal hole
            for (const edge of polygon) {
                this.triangles.push(new Triangle(edge.p1, edge.p2, point));
            }
        }

        // Remove triangles that share vertices with super triangle
        this.triangles = this.triangles.filter(triangle => {
            return !triangle.p1.equals(p1) && !triangle.p1.equals(p2) && !triangle.p1.equals(p3) &&
                   !triangle.p2.equals(p1) && !triangle.p2.equals(p2) && !triangle.p2.equals(p3) &&
                   !triangle.p3.equals(p1) && !triangle.p3.equals(p2) && !triangle.p3.equals(p3);
        });
    }

    getTriangles() {
        return this.triangles;
    }
}
