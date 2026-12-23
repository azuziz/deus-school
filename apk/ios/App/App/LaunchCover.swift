import UIKit

/// The launch picture once more, over the web view, until the page has drawn itself. iOS takes its own launch screen away
/// as soon as the web view exists; on a slow connection there would be an empty screen for seconds.
/// Also the cover over a protected test (ScreenGuard), then with a line that says why.
final class LaunchCover: UIView {

    init(color: UIColor, words: String? = nil) {
        super.init(frame: .zero)
        backgroundColor = color
        let mark = UIImageView(image: UIImage(named: "LaunchMark"))
        mark.translatesAutoresizingMaskIntoConstraints = false
        addSubview(mark)
        // the same place and size as in LaunchScreen.storyboard, so that nothing jumps
        NSLayoutConstraint.activate([
            mark.centerXAnchor.constraint(equalTo: centerXAnchor),
            mark.centerYAnchor.constraint(equalTo: centerYAnchor),
            mark.widthAnchor.constraint(equalToConstant: 88),
            mark.heightAnchor.constraint(equalToConstant: 88),
        ])
        guard let words else { return }
        let label = UILabel()
        label.text = words
        label.font = .preferredFont(forTextStyle: .body)
        label.textColor = UIColor(named: "LaunchText")
        label.textAlignment = .center
        label.numberOfLines = 0
        label.translatesAutoresizingMaskIntoConstraints = false
        addSubview(label)
        NSLayoutConstraint.activate([
            label.topAnchor.constraint(equalTo: mark.bottomAnchor, constant: 28),
            label.leadingAnchor.constraint(equalTo: safeAreaLayoutGuide.leadingAnchor, constant: 32),
            label.trailingAnchor.constraint(equalTo: safeAreaLayoutGuide.trailingAnchor, constant: -32),
        ])
    }

    required init?(coder: NSCoder) { fatalError("only made in code") }

    func cover(_ view: UIView) {
        translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(self)
        NSLayoutConstraint.activate([
            topAnchor.constraint(equalTo: view.topAnchor),
            bottomAnchor.constraint(equalTo: view.bottomAnchor),
            leadingAnchor.constraint(equalTo: view.leadingAnchor),
            trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
    }

    func fade() {
        isUserInteractionEnabled = false
        UIView.animate(withDuration: 0.22, animations: { self.alpha = 0 }, completion: { _ in self.removeFromSuperview() })
    }
}
