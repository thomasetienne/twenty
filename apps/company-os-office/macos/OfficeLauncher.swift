import AppKit

struct OfficeLink {
    let action: String
    let agent: String

    init?(_ url: URL) {
        guard let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.scheme == "companyos-office",
              let action = parts.host, ["chat", "add"].contains(action),
              parts.user == nil, parts.password == nil, parts.port == nil,
              parts.query == nil, parts.fragment == nil else { return nil }

        let agent = String(parts.percentEncodedPath.dropFirst())
        guard parts.percentEncodedPath.first == "/",
              agent.range(of: "^[a-z][a-z0-9-]{0,30}$", options: .regularExpression) != nil
        else { return nil }
        self.action = action
        self.agent = agent
    }
}

final class OfficeLauncher: NSObject, NSApplicationDelegate {
    func application(_ application: NSApplication, open urls: [URL]) {
        guard urls.count == 1, let link = OfficeLink(urls[0]) else {
            showError("Ce lien ne correspond pas à un agent du Company OS.")
            return
        }

        let files = FileManager.default
        let cos = files.homeDirectoryForCurrentUser.appendingPathComponent(".local/bin/cos")
        guard files.isExecutableFile(atPath: cos.path) else {
            showError("Le lanceur Company OS est introuvable sur ce Mac.")
            return
        }

        if link.action == "add" {
            let alert = NSAlert()
            alert.messageText = "Préparer l’agent « \(link.agent) »"
            alert.informativeText = "Codex ouvrira sa session de configuration."
            alert.addButton(withTitle: "Ouvrir")
            alert.addButton(withTitle: "Annuler")
            guard alert.runModal() == .alertFirstButtonReturn else {
                application.terminate(nil)
                return
            }
        }

        do {
            let directory = files.temporaryDirectory.appendingPathComponent("office-" + UUID().uuidString)
            try files.createDirectory(at: directory, withIntermediateDirectories: false,
                                      attributes: [.posixPermissions: 0o700])
            let command = directory.appendingPathComponent("\(link.agent).command")
            let script = """
            #!/bin/bash
            /bin/rm -f -- "$0"
            /bin/rmdir -- "$(dirname "$0")" 2>/dev/null || true
            export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
            unset HOMEBREW_NO_AUTO_UPDATE
            exec "$HOME/.local/bin/cos" \(link.action) \(link.agent)
            """
            try script.write(to: command, atomically: true, encoding: .utf8)
            try files.setAttributes([.posixPermissions: 0o700], ofItemAtPath: command.path)

            openSession(command, application: application)
        } catch {
            showError("Impossible de préparer la session Codex.")
        }
    }

    private func openSession(_ command: URL, application: NSApplication) {
        let workspace = NSWorkspace.shared
        guard let ghostty = workspace.urlForApplication(withBundleIdentifier: "com.mitchellh.ghostty") else {
            openInTerminal(command, application: application)
            return
        }

        let configuration = NSWorkspace.OpenConfiguration()
        configuration.createsNewApplicationInstance = true
        configuration.arguments = [
            "--window-save-state=never",
            "--wait-after-command=true",
            "-e", "/bin/bash", command.path,
        ]
        workspace.openApplication(at: ghostty, configuration: configuration) { _, error in
            DispatchQueue.main.async {
                if error != nil {
                    self.openInTerminal(command, application: application)
                } else {
                    application.terminate(nil)
                }
            }
        }
    }

    private func openInTerminal(_ command: URL, application: NSApplication) {
        let terminal = URL(fileURLWithPath: "/System/Applications/Utilities/Terminal.app")
        NSWorkspace.shared.open([command], withApplicationAt: terminal,
                                configuration: NSWorkspace.OpenConfiguration()) { _, error in
            DispatchQueue.main.async {
                if error != nil {
                    self.showError("Impossible d’ouvrir la session Codex dans Terminal.")
                } else {
                    application.terminate(nil)
                }
            }
        }
    }

    private func showError(_ message: String) {
        NSApplication.shared.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = "Bureau des agents"
        alert.informativeText = message
        alert.runModal()
        NSApplication.shared.terminate(nil)
    }
}

if CommandLine.arguments.dropFirst().first == "--check-url" {
    guard CommandLine.arguments.count == 3,
          let url = URL(string: CommandLine.arguments[2]), let link = OfficeLink(url)
    else { exit(2) }
    print("\(link.action) \(link.agent)")
    exit(0)
}

let application = NSApplication.shared
let launcher = OfficeLauncher()
application.delegate = launcher
application.run()
