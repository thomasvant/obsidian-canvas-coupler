import { Plugin, TFile, Menu, Notice } from "obsidian"

export default class CanvasCouplerPlugin extends Plugin {

	async onload() {
		// Right-click menu
		this.registerEvent(
			this.app.workspace.on("file-menu", (menu, file) => {
				if (file instanceof TFile && file.extension === "md") {
					this.addMenuItem(menu, file)
				}
			})
		)

		// Rename sync
		this.registerEvent(
			this.app.vault.on("rename", (file, oldPath) => {
				if (file instanceof TFile && file.extension === "md") {
					this.syncCanvas(file, oldPath)
				}
			})
		)
	}

	onunload() {}

	/* =========================
	   Context menu
	   ========================= */

	private addMenuItem(menu: Menu, file: TFile) {
		menu.addItem(item =>
			item
				.setTitle("Create and link canvas")
				.setIcon("layout")
				.onClick(() => this.createAndLinkCanvas(file))
		)
	}

	/* =========================
	   Canvas creation & linking
	   ========================= */

	private async createAndLinkCanvas(file: TFile) {
		const canvasPath = this.getCanvasPath(file)

		if (this.app.vault.getAbstractFileByPath(canvasPath)) {
			new Notice("Canvas already exists")
			return
		}

		try {
			await this.app.vault.create(canvasPath, this.emptyCanvas())
			await this.insertCanvasLink(file)
			new Notice("Canvas created and linked")
		} catch (err) {
			console.error(err)
			new Notice("Failed to create canvas")
		}
	}

	private emptyCanvas() {
		return JSON.stringify({ nodes: [], edges: [] }, null, 2)
	}

	private async insertCanvasLink(file: TFile) {
		const content = await this.app.vault.read(file)
		const link = `![[${file.basename}.canvas]]`

		if (!content.includes(link)) {
			await this.app.vault.modify(file, content + "\n\n" + link + "\n")
		}
	}

	/* =========================
	   Rename syncing
	   ========================= */

	private async syncCanvas(file: TFile, oldPath: string) {
		const oldBaseName = this.basenameFromPath(oldPath)
		if (!oldBaseName) return

		const oldCanvasPath = this.canvasPathFromBase(oldPath, oldBaseName)
		const canvasFile = this.app.vault.getAbstractFileByPath(oldCanvasPath)
		if (!(canvasFile instanceof TFile)) return

		const newCanvasPath = this.getCanvasPath(file)

		try {
			await this.app.vault.rename(canvasFile, newCanvasPath)
			await this.updateCanvasLink(file, oldBaseName)
		} catch (err) {
			console.error("Failed to sync canvas rename", err)
		}
	}

	private async updateCanvasLink(file: TFile, oldBaseName: string) {
		const content = await this.app.vault.read(file)

		const oldLink = `![[${oldBaseName}.canvas]]`
		const newLink = `![[${file.basename}.canvas]]`

		// Performing split and join as ES2019 does not yet allow replaceAll
		const updated = content.split(oldLink).join(newLink)

		if (updated !== content) {
			await this.app.vault.modify(file, updated)
		}
	}

	/* =========================
	   Path helpers
	   ========================= */

	private getCanvasPath(file: TFile) {
		const parent = file.parent?.path
		return parent ? `${parent}/${file.basename}.canvas` : `${file.basename}.canvas`
	}

	private basenameFromPath(path: string) {
		return path.split("/").pop()?.replace(/\.md$/, "")
	}

	private canvasPathFromBase(path: string, base: string) {
		const folder = path.split("/").slice(0, -1).join("/")
		return folder ? `${folder}/${base}.canvas` : `${base}.canvas`
	}
}
