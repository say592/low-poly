/**
 * Image triangulation and low-poly conversion
 */

class LowPolyConverter {
    constructor(imageData, width, height) {
        this.imageData = imageData;
        this.width = width;
        this.height = height;
        this.pixels = imageData.data;
    }

    /**
     * Generate sample points from the image using edge detection
     */
    generatePoints(numPoints) {
        const points = [];

        // Add corner points
        points.push(new Point(0, 0));
        points.push(new Point(this.width - 1, 0));
        points.push(new Point(0, this.height - 1));
        points.push(new Point(this.width - 1, this.height - 1));

        // Add edge points
        const edgePointCount = Math.floor(numPoints * 0.2);
        for (let i = 0; i < edgePointCount; i++) {
            const side = Math.floor(Math.random() * 4);
            let x, y;

            switch (side) {
                case 0: // Top
                    x = Math.floor(Math.random() * this.width);
                    y = 0;
                    break;
                case 1: // Right
                    x = this.width - 1;
                    y = Math.floor(Math.random() * this.height);
                    break;
                case 2: // Bottom
                    x = Math.floor(Math.random() * this.width);
                    y = this.height - 1;
                    break;
                case 3: // Left
                    x = 0;
                    y = Math.floor(Math.random() * this.height);
                    break;
            }

            points.push(new Point(x, y));
        }

        // Calculate edge strength (simplified Sobel operator)
        const edgeMap = this.calculateEdgeMap();

        // Sample points based on edge strength
        const remainingPoints = numPoints - points.length;
        const sampledPoints = this.samplePointsByEdgeStrength(edgeMap, remainingPoints);
        points.push(...sampledPoints);

        return points;
    }

    /**
     * Calculate edge strength using simplified gradient
     */
    calculateEdgeMap() {
        const edgeMap = new Float32Array(this.width * this.height);

        for (let y = 1; y < this.height - 1; y++) {
            for (let x = 1; x < this.width - 1; x++) {
                const idx = y * this.width + x;

                // Get surrounding pixels
                const center = this.getGrayscale(x, y);
                const left = this.getGrayscale(x - 1, y);
                const right = this.getGrayscale(x + 1, y);
                const top = this.getGrayscale(x, y - 1);
                const bottom = this.getGrayscale(x, y + 1);

                // Calculate gradient
                const gx = right - left;
                const gy = bottom - top;
                const magnitude = Math.sqrt(gx * gx + gy * gy);

                edgeMap[idx] = magnitude;
            }
        }

        return edgeMap;
    }

    /**
     * Get grayscale value at position
     */
    getGrayscale(x, y) {
        const idx = (y * this.width + x) * 4;
        const r = this.pixels[idx];
        const g = this.pixels[idx + 1];
        const b = this.pixels[idx + 2];
        return 0.299 * r + 0.587 * g + 0.114 * b;
    }

    /**
     * Sample points weighted by edge strength
     */
    samplePointsByEdgeStrength(edgeMap, numPoints) {
        const points = [];

        // Create cumulative distribution
        let totalEdgeStrength = 0;
        for (let i = 0; i < edgeMap.length; i++) {
            totalEdgeStrength += edgeMap[i] + 0.1; // Add small bias for uniform sampling
        }

        // Also add some random points for better coverage
        const randomPoints = Math.floor(numPoints * 0.3);
        const weightedPoints = numPoints - randomPoints;

        // Weighted sampling
        for (let i = 0; i < weightedPoints; i++) {
            let random = Math.random() * totalEdgeStrength;
            let sum = 0;

            for (let j = 0; j < edgeMap.length; j++) {
                sum += edgeMap[j] + 0.1;
                if (sum >= random) {
                    const x = j % this.width;
                    const y = Math.floor(j / this.width);
                    points.push(new Point(x, y));
                    break;
                }
            }
        }

        // Random sampling
        for (let i = 0; i < randomPoints; i++) {
            const x = Math.floor(Math.random() * this.width);
            const y = Math.floor(Math.random() * this.height);
            points.push(new Point(x, y));
        }

        return points;
    }

    /**
     * Get average color of a triangle
     */
    getTriangleColor(triangle) {
        const samples = 50; // Number of sample points per triangle
        let r = 0, g = 0, b = 0, count = 0;

        // Sample random points within the triangle
        const minX = Math.floor(Math.min(triangle.p1.x, triangle.p2.x, triangle.p3.x));
        const maxX = Math.ceil(Math.max(triangle.p1.x, triangle.p2.x, triangle.p3.x));
        const minY = Math.floor(Math.min(triangle.p1.y, triangle.p2.y, triangle.p3.y));
        const maxY = Math.ceil(Math.max(triangle.p1.y, triangle.p2.y, triangle.p3.y));

        const samplePoints = Math.max(samples, (maxX - minX) * (maxY - minY) * 0.1);

        for (let i = 0; i < samplePoints; i++) {
            const x = minX + Math.random() * (maxX - minX);
            const y = minY + Math.random() * (maxY - minY);

            if (this.isPointInTriangle(x, y, triangle)) {
                const color = this.getPixelColor(Math.floor(x), Math.floor(y));
                if (color) {
                    r += color.r;
                    g += color.g;
                    b += color.b;
                    count++;
                }
            }
        }

        if (count === 0) {
            // Fallback to centroid color
            const centroid = triangle.getCentroid();
            return this.getPixelColor(Math.floor(centroid.x), Math.floor(centroid.y)) ||
                   { r: 128, g: 128, b: 128 };
        }

        return {
            r: Math.floor(r / count),
            g: Math.floor(g / count),
            b: Math.floor(b / count)
        };
    }

    /**
     * Check if point is inside triangle using barycentric coordinates
     */
    isPointInTriangle(x, y, triangle) {
        const p1 = triangle.p1;
        const p2 = triangle.p2;
        const p3 = triangle.p3;

        const denom = ((p2.y - p3.y) * (p1.x - p3.x) + (p3.x - p2.x) * (p1.y - p3.y));
        const a = ((p2.y - p3.y) * (x - p3.x) + (p3.x - p2.x) * (y - p3.y)) / denom;
        const b = ((p3.y - p1.y) * (x - p3.x) + (p1.x - p3.x) * (y - p3.y)) / denom;
        const c = 1 - a - b;

        return a >= 0 && a <= 1 && b >= 0 && b <= 1 && c >= 0 && c <= 1;
    }

    /**
     * Get pixel color at position
     */
    getPixelColor(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return null;
        }

        const idx = (y * this.width + x) * 4;
        return {
            r: this.pixels[idx],
            g: this.pixels[idx + 1],
            b: this.pixels[idx + 2]
        };
    }

    /**
     * Render triangles to canvas
     */
    renderToCanvas(ctx, triangles) {
        ctx.clearRect(0, 0, this.width, this.height);

        for (const triangle of triangles) {
            const color = this.getTriangleColor(triangle);

            ctx.fillStyle = `rgb(${color.r}, ${color.g}, ${color.b})`;
            ctx.strokeStyle = `rgb(${color.r}, ${color.g}, ${color.b})`;
            ctx.lineWidth = 0.5;

            ctx.beginPath();
            ctx.moveTo(triangle.p1.x, triangle.p1.y);
            ctx.lineTo(triangle.p2.x, triangle.p2.y);
            ctx.lineTo(triangle.p3.x, triangle.p3.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    }

    /**
     * Generate SVG from triangles
     */
    generateSVG(triangles) {
        let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${this.width}" height="${this.height}" viewBox="0 0 ${this.width} ${this.height}">
  <rect width="100%" height="100%" fill="#ffffff"/>
`;

        for (const triangle of triangles) {
            const color = this.getTriangleColor(triangle);
            const colorStr = `rgb(${color.r},${color.g},${color.b})`;

            const points = `${triangle.p1.x},${triangle.p1.y} ${triangle.p2.x},${triangle.p2.y} ${triangle.p3.x},${triangle.p3.y}`;

            svg += `  <polygon points="${points}" fill="${colorStr}" stroke="${colorStr}" stroke-width="0.5"/>\n`;
        }

        svg += '</svg>';
        return svg;
    }

    /**
     * Simplify triangulation by removing triangles
     * This is a simplified version - just reduces to target count
     */
    simplifyTriangulation(triangles, targetCount) {
        if (triangles.length <= targetCount) {
            return triangles;
        }

        // Score triangles by "importance" (larger, less detailed triangles can be removed)
        const scoredTriangles = triangles.map(tri => {
            const area = this.triangleArea(tri);
            const variance = this.triangleColorVariance(tri);
            // Higher score = more important
            const score = variance / Math.max(area, 1);
            return { triangle: tri, score };
        });

        // Sort by score (ascending - least important first)
        scoredTriangles.sort((a, b) => a.score - b.score);

        // Keep the most important triangles
        const keepCount = targetCount;
        return scoredTriangles.slice(-keepCount).map(item => item.triangle);
    }

    /**
     * Calculate triangle area
     */
    triangleArea(triangle) {
        const a = triangle.p1.x * (triangle.p2.y - triangle.p3.y);
        const b = triangle.p2.x * (triangle.p3.y - triangle.p1.y);
        const c = triangle.p3.x * (triangle.p1.y - triangle.p2.y);
        return Math.abs((a + b + c) / 2);
    }

    /**
     * Calculate color variance within triangle (measure of detail)
     */
    triangleColorVariance(triangle) {
        const samples = 20;
        const colors = [];

        const minX = Math.floor(Math.min(triangle.p1.x, triangle.p2.x, triangle.p3.x));
        const maxX = Math.ceil(Math.max(triangle.p1.x, triangle.p2.x, triangle.p3.x));
        const minY = Math.floor(Math.min(triangle.p1.y, triangle.p2.y, triangle.p3.y));
        const maxY = Math.ceil(Math.max(triangle.p1.y, triangle.p2.y, triangle.p3.y));

        for (let i = 0; i < samples; i++) {
            const x = minX + Math.random() * (maxX - minX);
            const y = minY + Math.random() * (maxY - minY);

            if (this.isPointInTriangle(x, y, triangle)) {
                const color = this.getPixelColor(Math.floor(x), Math.floor(y));
                if (color) {
                    colors.push(color);
                }
            }
        }

        if (colors.length < 2) return 0;

        // Calculate variance
        const avgR = colors.reduce((sum, c) => sum + c.r, 0) / colors.length;
        const avgG = colors.reduce((sum, c) => sum + c.g, 0) / colors.length;
        const avgB = colors.reduce((sum, c) => sum + c.b, 0) / colors.length;

        const variance = colors.reduce((sum, c) => {
            return sum + Math.pow(c.r - avgR, 2) + Math.pow(c.g - avgG, 2) + Math.pow(c.b - avgB, 2);
        }, 0) / colors.length;

        return Math.sqrt(variance);
    }
}
