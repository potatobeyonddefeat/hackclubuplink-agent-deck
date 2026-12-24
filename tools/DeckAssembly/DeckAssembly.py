"""Run in Fusion after generating the panel hardware and printed parts."""

from pathlib import Path
import traceback

import adsk.core
import adsk.fusion


def run(context):
    root = Path(__file__).resolve().parents[2]
    work = root / "tools" / "build"
    inputs = [root / "PCB" / "AgentDeck.step",
              *(root / "production" / (part + ".step")
                for part in ("Tray", "SwitchPlate", "Lid", "Bezel")),
              work / "Panel.step"]
    app = adsk.core.Application.get()
    try:
        for path in inputs:
            if not path.exists():
                raise FileNotFoundError(path)
        doc = app.documents.add(adsk.core.DocumentTypes.FusionDesignDocumentType)
        design = adsk.fusion.Design.cast(doc.products.itemByProductType("DesignProductType"))
        design.designType = adsk.fusion.DesignTypes.DirectDesignType
        assembly = design.rootComponent
        imports = app.importManager
        with (work / "fusion.log").open("w") as log:
            for path in inputs:
                occ = assembly.occurrences.addNewComponent(adsk.core.Matrix3D.create())
                comp = occ.component
                comp.name = path.stem
                options = imports.createSTEPImportOptions(str(path))
                if not imports.importToTarget(options, comp):
                    raise RuntimeError("Could not import " + path.name)
                print(path.name, comp.bRepBodies.count, comp.occurrences.count, file=log, flush=True)

            view = app.activeViewport
            camera = view.camera
            camera.viewOrientation = adsk.core.ViewOrientations.IsoTopRightViewOrientation
            camera.isFitView = True
            camera.isSmoothTransition = False
            view.camera = camera
            view.refresh()
            export = design.exportManager
            options = export.createSTEPExportOptions(str(work / "AgentDeck.step"))
            if not export.execute(options):
                raise RuntimeError("STEP export failed")
            print("Assembly exported", file=log)
            view.saveAsImageFile(str(work / "Fusion.png"), 1600, 1200)
    except Exception:
        if work.is_dir():
            with (work / "fusion.log").open("a") as log:
                log.write(traceback.format_exc())
        app.userInterface.messageBox(traceback.format_exc())
