/**
 * Main Application Controller
 * Handles UI interactions and coordinates modules
 */

import { ColorUtils } from './colorUtils.js';
import { ColorHarmony } from './colorHarmony.js';
import { GradientGenerator } from './gradientGenerator.js';
import { ImageColorExtractor } from './imageColorExtractor.js';
import { LogoResizer } from './logoResizer.js';
import { PDFExporter } from './pdfExporter.js';

class ColorPaletteApp {
    constructor() {
        this.currentColor = '#FF5733';
        this.currentTab = 'hex';
        this.currentHarmonies = null;
        this.currentGradients = null;
        this.currentLogoFile = null;
        this.currentLogoUrl = '';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.generatePalette(this.currentColor);
    }

    setupEventListeners() {
        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // Hex input
        const hexInput = document.getElementById('hex-input');
        hexInput.addEventListener('input', (e) => {
            let value = e.target.value;
            if (!value.startsWith('#')) {
                value = '#' + value;
                e.target.value = value;
            }
            if (ColorUtils.isValidHex(value)) {
                this.currentColor = ColorUtils.normalizeHex(value);
                document.getElementById('color-picker').value = this.currentColor;
            }
        });

        hexInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && ColorUtils.isValidHex(e.target.value)) {
                this.generatePalette(this.currentColor);
            }
        });

        // Color picker
        const colorPicker = document.getElementById('color-picker');
        colorPicker.addEventListener('input', (e) => {
            this.currentColor = e.target.value.toUpperCase();
            hexInput.value = this.currentColor;
        });

        // RGB inputs
        const rInput = document.getElementById('r-input');
        const gInput = document.getElementById('g-input');
        const bInput = document.getElementById('b-input');

        const updateFromRgb = () => {
            const r = parseInt(rInput.value) || 0;
            const g = parseInt(gInput.value) || 0;
            const b = parseInt(bInput.value) || 0;

            if (r >= 0 && r <= 255 && g >= 0 && g <= 255 && b >= 0 && b <= 255) {
                this.currentColor = ColorUtils.rgbToHex(r, g, b);
                hexInput.value = this.currentColor;
                colorPicker.value = this.currentColor;
            }
        };

        [rInput, gInput, bInput].forEach(input => {
            input.addEventListener('input', updateFromRgb);
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    updateFromRgb();
                    this.generatePalette(this.currentColor);
                }
            });
        });

        // Image upload
        const imageInput = document.getElementById('image-input');
        imageInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (file) {
                await this.handleImageUpload(file);
            }
        });

        // Paste image button
        const pasteImageBtn = document.getElementById('paste-image-btn');
        pasteImageBtn.addEventListener('click', async () => {
            await this.handleImagePaste();
        });

        // Logo upload
        const logoInput = document.getElementById('logo-input');
        logoInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (file) {
                await this.handleLogoUpload(file);
            }
        });

        const logoUrlInput = document.getElementById('logo-url-input');
        logoUrlInput.addEventListener('input', (e) => {
            this.currentLogoUrl = e.target.value.trim();
        });

        // Download logo button
        const downloadLogoBtn = document.getElementById('download-logo-btn');
        downloadLogoBtn.addEventListener('click', () => {
            const canvas = document.getElementById('logo-canvas');
            LogoResizer.downloadCanvas(canvas, 'logo_214x70.png');
            this.showNotification('Logo descargado correctamente');
        });

        // Generate button
        const generateBtn = document.getElementById('generate-btn');
        generateBtn.addEventListener('click', () => {
            this.generatePalette(this.currentColor);
        });

        // Export JSON
        document.getElementById('export-json-btn').addEventListener('click', () => this.openExportDialog());
        document.getElementById('export-cancel').addEventListener('click', () => document.getElementById('export-dialog').close());
        document.getElementById('export-confirm').addEventListener('click', () => this.downloadExportJson());
        const setAll = (v) => { this.exportGroups.forEach(g => g.items.forEach(i => { i.checked = v; })); this.renderExportList(); };
        document.getElementById('export-select-all').addEventListener('click', () => setAll(true));
        document.getElementById('export-select-none').addEventListener('click', () => setAll(false));

        // Export PDF button
        const exportPdfBtn = document.getElementById('export-pdf-btn');
        exportPdfBtn.addEventListener('click', async () => {
            const logoCanvas = document.getElementById('logo-canvas');
            await PDFExporter.exportWithPrompt(
                this.currentColor,
                this.currentHarmonies,
                this.currentGradients,
                this.currentLogoUrl,
                this.currentLogoFile,
                logoCanvas.width > 0 ? logoCanvas : null
            );
        });
    }

    /* ---------- Exportación JSON ---------- */

    collectExportCandidates() {
        const h = this.currentHarmonies || {};
        const grads = this.currentGradients || [];
        const sat = grads.find(g => g.name === 'Saturación');
        // Mismas categorías (y orden) que las primeras del PDF; vienen premarcadas
        const groups = [
            { title: 'Variaciones Monocromáticas', items: h.monochromatic || [], pre: true },
            { title: 'Saturación', items: sat ? sat.colors : [], pre: true },
            { title: 'Complementarios/Secundarios', items: h.splitComplementary || [], pre: true, key: 'comp' },
            { title: 'Análogos', items: h.analogous || [] },
            { title: 'Triádicos', items: h.triadic || [] },
            { title: 'Tetrádicos', items: h.tetradic || [] },
            ...grads.filter(g => g !== sat).map(g => ({ title: `Paleta: ${g.name}`, items: g.colors }))
        ];
        const base = this.currentColor.toLowerCase();
        const seen = new Map();
        const out = [];
        groups.forEach(g => {
            const items = [];
            g.items.forEach(hex => {
                const key = hex.toLowerCase();
                if (seen.has(key)) {
                    if (g.pre) seen.get(key).checked = true;
                    return;
                }
                const item = { hex: key, name: '', role: 'otro', checked: !!g.pre, comp: g.key === 'comp' };
                seen.set(key, item);
                items.push(item);
            });
            if (items.length) out.push({ title: g.title, items });
        });
        const all = out.flatMap(g => g.items);
        const principal = seen.get(base) || all[0];
        if (principal) { principal.role = 'principal'; principal.name = 'Principal'; principal.checked = true; }
        const sec = all.find(i => i.comp && i !== principal);
        if (sec) { sec.role = 'secundario'; sec.name = 'Secundario'; sec.checked = true; }
        return out;
    }

    openExportDialog() {
        this.exportGroups = this.collectExportCandidates();
        const dialog = document.getElementById('export-dialog');
        const entity = document.getElementById('export-entity');
        if (!entity.value) entity.value = this.lastEntity || '';
        this.renderExportList();
        dialog.showModal();
    }

    renderExportList() {
        const list = document.getElementById('export-list');
        list.innerHTML = '';
        let n = 0;
        this.exportGroups.forEach(group => {
            const title = document.createElement('div');
            title.className = 'export-group-title';
            title.textContent = group.title;
            list.appendChild(title);

            group.items.forEach(item => {
                if (item.checked) n++;
                const row = document.createElement('div');
                row.className = 'export-row' + (item.checked ? ' is-checked' : '');

                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = item.checked;
                cb.setAttribute('aria-label', `Exportar ${item.hex}`);
                cb.addEventListener('change', () => {
                    item.checked = cb.checked;
                    row.classList.toggle('is-checked', cb.checked);
                    this.updateExportCount();
                });

                const sw = document.createElement('div');
                sw.className = 'export-swatch';
                sw.style.backgroundColor = item.hex;

                const hex = document.createElement('span');
                hex.className = 'export-hex';
                hex.textContent = item.hex.toUpperCase();

                const name = document.createElement('input');
                name.type = 'text';
                name.className = 'dialog-input';
                name.placeholder = 'Nombre';
                name.value = item.name;
                name.addEventListener('input', () => { item.name = name.value; });

                const role = document.createElement('select');
                role.className = 'dialog-select';
                [['principal', 'Principal'], ['secundario', 'Secundario'], ['otro', 'Otro']].forEach(([v, t]) => {
                    const o = document.createElement('option');
                    o.value = v; o.textContent = t; role.appendChild(o);
                });
                role.value = item.role;
                role.addEventListener('change', () => {
                    if (role.value !== 'otro') {
                        this.exportGroups.forEach(g => g.items.forEach(i => {
                            if (i !== item && i.role === role.value) i.role = 'otro';
                        }));
                        item.checked = true;
                    }
                    item.role = role.value;
                    this.renderExportList();
                });

                row.append(cb, sw, hex, name, role);
                list.appendChild(row);
            });
        });
        this.updateExportCount(n);
    }

    updateExportCount(n) {
        if (n === undefined) {
            n = this.exportGroups.reduce((a, g) => a + g.items.filter(i => i.checked).length, 0);
        }
        document.getElementById('export-count').textContent = `${n} seleccionado${n === 1 ? '' : 's'}`;
        document.getElementById('export-confirm').disabled = n === 0;
    }

    downloadExportJson() {
        const entidad = document.getElementById('export-entity').value.trim();
        const selected = this.exportGroups.flatMap(g => g.items).filter(i => i.checked);
        if (!selected.length) return;
        this.lastEntity = entidad;

        // Principal y secundario primero, conservando el orden original en el resto
        const order = { principal: 0, secundario: 1, otro: 2 };
        selected.sort((a, b) => order[a.role] - order[b.role]);

        let extra = 0;
        const data = {
            formato: 'colores-corporativos',
            version: 1,
            entidad: entidad || 'Sin nombre',
            fecha: new Date().toISOString().slice(0, 10),
            colores: selected.map(i => {
                const rgb = ColorUtils.hexToRgb(i.hex);
                const nombre = i.name.trim() ||
                    (i.role === 'principal' ? 'Principal' : i.role === 'secundario' ? 'Secundario' : `Color ${++extra}`);
                return { rol: i.role, nombre, hex: i.hex, rgb: `RGB(${rgb.r},${rgb.g},${rgb.b})` };
            })
        };

        const slug = (entidad || 'paleta').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'paleta';
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `colores-corporativos-${slug}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        document.getElementById('export-dialog').close();
        this.showNotification(`JSON exportado (${data.colores.length} colores)`);
    }

    switchTab(tabName) {
        this.currentTab = tabName;

        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tabName}-tab`).classList.add('active');
    }

    async handleImageUpload(file) {
        const canvas = document.getElementById('image-canvas');
        try {
            const color = await ImageColorExtractor.extractFromFile(file, canvas);
            this.currentColor = color;

            // Update inputs
            document.getElementById('hex-input').value = color;
            document.getElementById('color-picker').value = color;

            const rgb = ColorUtils.hexToRgb(color);
            document.getElementById('r-input').value = rgb.r;
            document.getElementById('g-input').value = rgb.g;
            document.getElementById('b-input').value = rgb.b;

            this.generatePalette(color);
            this.showNotification(`Color más abundante: ${color}`);
        } catch (error) {
            console.error('Error extracting color from image:', error);
            this.showNotification('Error al procesar la imagen', 'error');
        }
    }

    async handleImagePaste() {
        try {
            // Check if clipboard API is available
            if (!navigator.clipboard || !navigator.clipboard.read) {
                this.showNotification('Tu navegador no soporta pegar imágenes', 'error');
                return;
            }

            // Read from clipboard
            const clipboardItems = await navigator.clipboard.read();

            for (const clipboardItem of clipboardItems) {
                // Look for image types
                for (const type of clipboardItem.types) {
                    if (type.startsWith('image/')) {
                        const blob = await clipboardItem.getType(type);

                        // Convert blob to file
                        const file = new File([blob], 'pasted-image.png', { type: blob.type });

                        // Process the image
                        await this.handleImageUpload(file);
                        return;
                    }
                }
            }

            // No image found in clipboard
            this.showNotification('No hay imagen en el portapapeles', 'error');
        } catch (error) {
            console.error('Error pasting image:', error);
            if (error.name === 'NotAllowedError') {
                this.showNotification('Permiso denegado para acceder al portapapeles', 'error');
            } else {
                this.showNotification('Error al pegar imagen', 'error');
            }
        }
    }

    async handleLogoUpload(file) {
        const canvas = document.getElementById('logo-canvas');
        const container = document.getElementById('logo-preview-container');

        try {
            this.currentLogoFile = file;
            await LogoResizer.resizeLogoToCanvas(file, canvas);

            // Show preview container
            container.style.display = 'block';

            const info = LogoResizer.getCanvasInfo(canvas);
            this.showNotification(`Logo redimensionado: ${info.width}x${info.height}px`);
        } catch (error) {
            console.error('Error resizing logo:', error);
            this.showNotification('Error al procesar el logo', 'error');
        }
    }

    generatePalette(hex) {
        if (!ColorUtils.isValidHex(hex)) {
            this.showNotification('Color hexadecimal no válido', 'error');
            return;
        }

        hex = ColorUtils.normalizeHex(hex);
        this.currentColor = hex;

        // Update base color display
        this.updateBaseColor(hex);

        // Generate harmonies
        const harmonies = ColorHarmony.all(hex);

        // Store harmonies for PDF export
        this.currentHarmonies = harmonies;

        // Update complementary colors
        this.renderColorGrid('complementary-colors', harmonies.splitComplementary, {
            editable: true,
            onEdit: (index, newColor) => {
                this.updateHarmonyColor('splitComplementary', index, newColor);
            }
        });

        // Update analogous colors
        this.renderColorGrid('analogous-colors', harmonies.analogous);

        // Update triadic colors
        this.renderColorGrid('triadic-colors', harmonies.triadic);

        // Update tetradic colors
        this.renderColorGrid('tetradic-colors', harmonies.tetradic);

        // Update monochromatic colors
        this.renderColorGrid('monochromatic-colors', harmonies.monochromatic);

        // Generate gradients
        const gradients = GradientGenerator.generateVariations(hex);
        this.currentGradients = gradients;
        this.renderGradients();

        // Show export PDF button
        document.getElementById('export-pdf-btn').style.display = 'inline-flex';
        document.getElementById('export-json-btn').style.display = 'inline-flex';
    }

    updateBaseColor(hex) {
        const baseColorDiv = document.getElementById('base-color');
        const preview = baseColorDiv.querySelector('.color-preview');
        const hexValue = baseColorDiv.querySelector('.hex-value');
        const rgbValue = baseColorDiv.querySelector('.rgb-value');

        preview.style.backgroundColor = hex;

        const rgb = ColorUtils.hexToRgb(hex);
        hexValue.textContent = hex;
        rgbValue.textContent = `RGB(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    }

    renderColorGrid(containerId, colors, options = {}) {
        const container = document.getElementById(containerId);
        container.innerHTML = '';

        colors.forEach((color, index) => {
            const card = this.createColorCard(color, options, index);
            container.appendChild(card);
        });
    }

    createColorCard(hex, options = {}, index = 0) {
        const card = document.createElement('div');
        card.className = 'color-card';

        const swatch = document.createElement('div');
        swatch.className = 'color-swatch';
        swatch.style.backgroundColor = hex;

        const details = document.createElement('div');
        details.className = 'color-details';

        const hexSpan = document.createElement('span');
        hexSpan.className = 'color-hex';
        hexSpan.textContent = hex;

        const rgb = ColorUtils.hexToRgb(hex);
        const rgbSpan = document.createElement('span');
        rgbSpan.className = 'color-rgb';
        rgbSpan.textContent = `RGB(${rgb.r}, ${rgb.g}, ${rgb.b})`;

        details.appendChild(hexSpan);
        details.appendChild(rgbSpan);

        card.appendChild(swatch);
        card.appendChild(details);

        if (options.editable) {
            const actions = document.createElement('div');
            actions.className = 'color-card-actions';

            const copyBtn = document.createElement('button');
            copyBtn.className = 'color-card-action-btn';
            copyBtn.type = 'button';
            copyBtn.textContent = 'Copiar';
            copyBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.copyToClipboard(hex);
            });

            const editBtn = document.createElement('button');
            editBtn.className = 'color-card-action-btn color-card-edit-btn';
            editBtn.type = 'button';
            editBtn.textContent = 'Editar';

            const colorInput = document.createElement('input');
            colorInput.type = 'color';
            colorInput.className = 'color-card-input';
            colorInput.value = hex;

            editBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                colorInput.click();
            });

            colorInput.addEventListener('input', (e) => {
                options.onEdit?.(index, e.target.value.toUpperCase());
            });

            actions.appendChild(copyBtn);
            actions.appendChild(editBtn);
            card.appendChild(actions);
            card.appendChild(colorInput);
        } else {
            // Copy to clipboard on click
            card.addEventListener('click', () => {
                this.copyToClipboard(hex);
            });
        }

        return card;
    }

    updateHarmonyColor(harmonyKey, colorIndex, newColor) {
        if (!this.currentHarmonies?.[harmonyKey]?.[colorIndex]) {
            return;
        }

        this.currentHarmonies[harmonyKey][colorIndex] = newColor;
        this.renderColorGrid('complementary-colors', this.currentHarmonies[harmonyKey], {
            editable: true,
            onEdit: (index, updatedColor) => {
                this.updateHarmonyColor(harmonyKey, index, updatedColor);
            }
        });
        this.showNotification(`Color actualizado a ${newColor}`);
    }

    renderGradients() {
        const container = document.getElementById('gradients');
        container.innerHTML = '';

        const gradients = this.currentGradients || [];

        gradients.forEach((gradient, gradientIndex) => {
            const item = document.createElement('div');
            item.className = 'gradient-item';

            const label = document.createElement('div');
            label.className = 'gradient-label';
            label.textContent = gradient.name;

            const colorsContainer = document.createElement('div');
            colorsContainer.className = 'gradient-colors';

            // Render each of the 4 colors
            gradient.colors.forEach((color, colorIndex) => {
                const colorItem = document.createElement('div');
                colorItem.className = 'gradient-color-item';

                const swatch = document.createElement('div');
                swatch.className = 'gradient-color-swatch';
                swatch.style.backgroundColor = color;

                const hexLabel = document.createElement('div');
                hexLabel.className = 'gradient-color-hex';
                hexLabel.textContent = color;

                const actions = document.createElement('div');
                actions.className = 'gradient-color-actions';

                const copyBtn = document.createElement('button');
                copyBtn.className = 'gradient-action-btn';
                copyBtn.type = 'button';
                copyBtn.textContent = 'Copiar';
                copyBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.copyToClipboard(color);
                });

                const editBtn = document.createElement('button');
                editBtn.className = 'gradient-action-btn gradient-edit-btn';
                editBtn.type = 'button';
                editBtn.textContent = 'Editar';

                const colorInput = document.createElement('input');
                colorInput.type = 'color';
                colorInput.className = 'gradient-color-input';
                colorInput.value = color;

                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    colorInput.click();
                });

                colorInput.addEventListener('input', (e) => {
                    this.updateGradientColor(gradientIndex, colorIndex, e.target.value.toUpperCase());
                });

                actions.appendChild(copyBtn);
                actions.appendChild(editBtn);

                colorItem.appendChild(swatch);
                colorItem.appendChild(hexLabel);
                colorItem.appendChild(actions);
                colorItem.appendChild(colorInput);
                colorsContainer.appendChild(colorItem);
            });

            item.appendChild(label);
            item.appendChild(colorsContainer);
            container.appendChild(item);
        });
    }

    updateGradientColor(gradientIndex, colorIndex, newColor) {
        if (!this.currentGradients?.[gradientIndex]?.colors?.[colorIndex]) {
            return;
        }

        this.currentGradients[gradientIndex].colors[colorIndex] = newColor;
        this.renderGradients();
        this.showNotification(`Color actualizado a ${newColor}`);
    }

    copyToClipboard(text, message = 'Color copiado al portapapeles') {
        navigator.clipboard.writeText(text).then(() => {
            this.showNotification(message);
        }).catch(err => {
            console.error('Error copying to clipboard:', err);
        });
    }

    showNotification(message, type = 'success') {
        // Remove existing notification
        const existing = document.querySelector('.copy-notification');
        if (existing) {
            existing.remove();
        }

        const notification = document.createElement('div');
        notification.className = 'copy-notification';
        notification.textContent = message;

        if (type === 'error') {
            notification.style.background = '#e11d48';
        }

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 2000);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new ColorPaletteApp();
});
