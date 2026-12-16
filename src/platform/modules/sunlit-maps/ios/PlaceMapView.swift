import ExpoModulesCore
import MapKit

final class PlaceMapView: ExpoView {
    var latitude: Double?
    var longitude: Double?

    private static let snapshots: NSCache<NSString, UIImage> = {
        let cache = NSCache<NSString, UIImage>()
        cache.totalCostLimit = 8 * 1024 * 1024
        return cache
    }()

    private let imageView = UIImageView()
    private var snapshotter: MKMapSnapshotter?
    private var representedSnapshot: String?

    required init(appContext: AppContext? = nil) {
        super.init(appContext: appContext)
        imageView.frame = bounds
        imageView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        addSubview(imageView)
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window == nil {
            cancelSnapshot()
        } else {
            loadSnapshot()
        }
    }

    override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        if traitCollection.hasDifferentColorAppearance(comparedTo: previousTraitCollection) {
            loadSnapshot()
        }
    }

    private func cancelSnapshot() {
        representedSnapshot = nil
        snapshotter?.cancel()
        snapshotter = nil
    }

    func loadSnapshot() {
        guard window != nil, let latitude, let longitude else { return }
        let key = "\(latitude),\(longitude)-\(traitCollection.userInterfaceStyle.rawValue)"
        guard representedSnapshot != key else { return }
        cancelSnapshot()
        representedSnapshot = key
        imageView.image = Self.snapshots.object(forKey: key as NSString)
        guard imageView.image == nil else { return }

        let center = CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
        guard CLLocationCoordinate2DIsValid(center) else { return }
        let options = MKMapSnapshotter.Options()
        options.region = MKCoordinateRegion(center: center, latitudinalMeters: 700, longitudinalMeters: 700)
        options.size = CGSize(width: 96, height: 96)
        options.traitCollection = traitCollection
        options.pointOfInterestFilter = .excludingAll
        let snapshotter = MKMapSnapshotter(options: options)
        self.snapshotter = snapshotter
        snapshotter.start(with: .main) { [weak self, weak snapshotter] snapshot, _ in
            guard let self, let snapshotter, self.snapshotter === snapshotter else { return }
            self.snapshotter = nil
            guard let image = snapshot?.image else { return }
            let cost = Int(image.size.width * image.size.height * image.scale * image.scale * 4)
            Self.snapshots.setObject(image, forKey: key as NSString, cost: cost)
            self.imageView.image = image
        }
    }
}
