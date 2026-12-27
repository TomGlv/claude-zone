' Lance le serveur Claude Zone sans fenetre.
Set fso = CreateObject("Scripting.FileSystemObject")
dossier = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "node """ & dossier & "\server.mjs""", 0, False
