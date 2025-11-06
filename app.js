/**
 * Main application logic
 */

class LowPolyApp {
    constructor() {
        this.image = null;
        this.originalCanvas = document.getElementById('originalCanvas');
        this.resultCanvas = document.getElementById('resultCanvas');
        this.originalCtx = this.originalCanvas.getContext('2d');
        this.resultCtx = this.resultCanvas.getContext('2d');

        this.currentTriangles = null;
        this.currentConverter = null;

        this.initializeUI();
        this.setupEventListeners();
    }

    initializeUI() {
        // Sync slider and input
        const triangleSlider = document.getElementById('triangleSlider');
        const triangleInput = document.getElementById('triangleInput');
        const pointSlider = document.getElementById('pointSlider');
        const pointInput = document.getElementById('pointInput');

        triangleSlider.addEventListener('input', (e) => {
            triangleInput.value = e.target.value;
        });

        triangleInput.addEventListener('input', (e) => {
            const value = Math.max(50, Math.min(5000, parseInt(e.target.value) || 500));
            triangleInput.value = value;
            triangleSlider.value = value;
        });

        pointSlider.addEventListener('input', (e) => {
            pointInput.value = e.target.value;
        });

        pointInput.addEventListener('input', (e) => {
            const value = Math.max(50, Math.min(2000, parseInt(e.target.value) || 500));
            pointInput.value = value;
            pointSlider.value = value;
        });
    }

    setupEventListeners() {
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');
        const generateBtn = document.getElementById('generateBtn');
        const downloadBtn = document.getElementById('downloadBtn');

        // Click to upload
        uploadArea.addEventListener('click', () => {
            fileInput.click();
        });

        // File selected
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.loadImage(file);
            }
        });

        // Drag and drop
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');

            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                this.loadImage(file);
            }
        });

        // Generate button
        generateBtn.addEventListener('click', () => {
            this.generate();
        });

        // Download button
        downloadBtn.addEventListener('click', () => {
            this.downloadSVG();
        });
    }

    loadImage(file) {
        const reader = new FileReader();

        reader.onload = (e) => {
            const img = new Image();

            img.onload = () => {
                this.image = img;
                this.displayOriginalImage();
                document.getElementById('generateBtn').disabled = false;
                document.getElementById('downloadBtn').disabled = true;
            };

            img.src = e.target.result;
        };

        reader.readAsDataURL(file);
    }

    displayOriginalImage() {
        // Calculate canvas size (max 800px while maintaining aspect ratio)
        const maxSize = 800;
        let width = this.image.width;
        let height = this.image.height;

        if (width > maxSize || height > maxSize) {
            if (width > height) {
                height = (height / width) * maxSize;
                width = maxSize;
            } else {
                width = (width / height) * maxSize;
                height = maxSize;
            }
        }

        this.originalCanvas.width = width;
        this.originalCanvas.height = height;
        this.resultCanvas.width = width;
        this.resultCanvas.height = height;

        this.originalCtx.drawImage(this.image, 0, 0, width, height);
    }

    async generate() {
        if (!this.image) return;

        const generateBtn = document.getElementById('generateBtn');
        const downloadBtn = document.getElementById('downloadBtn');
        const processingIndicator = document.getElementById('processingIndicator');

        generateBtn.disabled = true;
        downloadBtn.disabled = true;
        processingIndicator.style.display = 'block';

        // Use setTimeout to allow UI to update
        setTimeout(() => {
            try {
                const pointCount = parseInt(document.getElementById('pointInput').value) || 500;
                const triangleCount = parseInt(document.getElementById('triangleInput').value) || 500;

                // Get image data
                const imageData = this.originalCtx.getImageData(
                    0, 0,
                    this.originalCanvas.width,
                    this.originalCanvas.height
                );

                // Create converter
                this.currentConverter = new LowPolyConverter(
                    imageData,
                    this.originalCanvas.width,
                    this.originalCanvas.height
                );

                // Generate points
                console.log(`Generating ${pointCount} sample points...`);
                const points = this.currentConverter.generatePoints(pointCount);

                // Perform Delaunay triangulation
                console.log('Performing Delaunay triangulation...');
                const delaunay = new Delaunay(points);
                let triangles = delaunay.getTriangles();

                console.log(`Generated ${triangles.length} triangles`);

                // Simplify if needed
                if (triangles.length > triangleCount) {
                    console.log(`Simplifying to ${triangleCount} triangles...`);
                    triangles = this.currentConverter.simplifyTriangulation(triangles, triangleCount);
                }

                this.currentTriangles = triangles;

                // Render result
                console.log('Rendering result...');
                this.currentConverter.renderToCanvas(this.resultCtx, triangles);

                console.log('Done!');
                downloadBtn.disabled = false;

            } catch (error) {
                console.error('Error generating low poly image:', error);
                alert('An error occurred while processing the image. Please try again.');
            } finally {
                processingIndicator.style.display = 'none';
                generateBtn.disabled = false;
            }
        }, 100);
    }

    downloadSVG() {
        if (!this.currentTriangles || !this.currentConverter) return;

        const svg = this.currentConverter.generateSVG(this.currentTriangles);

        // Create blob and download
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'lowpoly-image.svg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        URL.revokeObjectURL(url);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new LowPolyApp();
});
