import UIKit
import Capacitor
import ContactsUI
import WidgetKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = LovelineViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

final class LovelineViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(LovelineContactsPlugin())
        bridge?.registerPluginInstance(LovelineWidgetPlugin())
    }
}

@objc(LovelineContactsPlugin)
final class LovelineContactsPlugin: CAPPlugin, CAPBridgedPlugin, CNContactPickerDelegate {
    let identifier = "LovelineContactsPlugin"
    let jsName = "LovelineContacts"
    let pluginMethods = [CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise)]
    private var pendingCall: CAPPluginCall?

    @objc func pick(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pendingCall == nil,
                  let presenter = self.bridge?.viewController,
                  presenter.presentedViewController == nil else {
                call.reject("Contact picker is already open or unavailable")
                return
            }

            let picker = CNContactPickerViewController()
            picker.delegate = self
            picker.displayedPropertyKeys = [CNContactEmailAddressesKey, CNContactPhoneNumbersKey]
            self.pendingCall = call
            presenter.present(picker, animated: true)
        }
    }

    func contactPickerDidCancel(_ picker: CNContactPickerViewController) {
        resolve([])
    }

    func contactPicker(_ picker: CNContactPickerViewController, didSelect contacts: [CNContact]) {
        resolve(contacts.map { contact in
            [
                "email": contact.emailAddresses.map { $0.value as String },
                "tel": contact.phoneNumbers.map { $0.value.stringValue }
            ]
        })
    }

    private func resolve(_ contacts: [[String: [String]]]) {
        let call = pendingCall
        pendingCall = nil
        call?.resolve(["contacts": contacts])
    }
}

@objc(LovelineWidgetPlugin)
final class LovelineWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "LovelineWidgetPlugin"
    let jsName = "LovelineWidget"
    let pluginMethods = [
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    @objc func configure(_ call: CAPPluginCall) {
        guard let token = call.getString("token"),
              token.range(of: "^[a-f0-9]{64}$", options: .regularExpression) != nil,
              let file = tokenFile else {
            call.reject("Widget App Group is unavailable.")
            return
        }
        do {
            try Data(token.utf8).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            WidgetCenter.shared.reloadTimelines(ofKind: "LovelinePartner")
            call.resolve()
        } catch {
            call.reject("Could not save the widget connection.")
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        if let file = tokenFile, FileManager.default.fileExists(atPath: file.path) {
            do { try FileManager.default.removeItem(at: file) }
            catch { call.reject("Could not clear the widget connection."); return }
        }
        WidgetCenter.shared.reloadTimelines(ofKind: "LovelinePartner")
        call.resolve()
    }

    private var tokenFile: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.jaiprakash.ghostline.widget")?
            .appendingPathComponent("widget-token")
    }
}
