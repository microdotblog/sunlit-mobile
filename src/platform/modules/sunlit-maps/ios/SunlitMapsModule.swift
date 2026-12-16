import ExpoModulesCore
import MapKit

public final class SunlitMapsModule: Module {
    private var activeSearch: (search: MKLocalSearch, promise: Promise)?

    public func definition() -> ModuleDefinition {
        Name("SunlitMaps")

        AsyncFunction("search") { [self] (query: String, latitude: Double, longitude: Double, promise: Promise) in
            self.cancelSearch()
            let center = CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
            guard CLLocationCoordinate2DIsValid(center) else {
                promise.reject("unavailable", "Unable to find your current location. Please try again.")
                return
            }
            let search = Self.localSearch(query: query, center: center)
            self.activeSearch = (search, promise)
            search.start { [weak self, weak search] response, error in
                guard let self, let search, self.activeSearch?.search === search else { return }
                self.activeSearch = nil
                if let error, (error as? MKError)?.code != .placemarkNotFound {
                    promise.reject("search", error.localizedDescription)
                } else {
                    promise.resolve(response?.mapItems.compactMap(Self.place) ?? [])
                }
            }
        }.runOnQueue(.main)

        AsyncFunction("cancelSearch") {
            self.cancelSearch()
        }.runOnQueue(.main)

        View(PlaceMapView.self) {
            Prop("latitude") { (view, latitude: Double) in
                view.latitude = latitude
            }
            Prop("longitude") { (view, longitude: Double) in
                view.longitude = longitude
            }
            OnViewDidUpdateProps { view in
                view.loadSnapshot()
            }
        }
    }

    private func cancelSearch() {
        guard let activeSearch else { return }
        self.activeSearch = nil
        activeSearch.search.cancel()
        activeSearch.promise.resolve([])
    }

    private static func localSearch(query: String, center: CLLocationCoordinate2D) -> MKLocalSearch {
        if query.isEmpty {
            return MKLocalSearch(request: MKLocalPointsOfInterestRequest(center: center, radius: 1000))
        }
        let request = MKLocalSearch.Request()
        request.naturalLanguageQuery = query
        request.region = MKCoordinateRegion(center: center, latitudinalMeters: 10000, longitudinalMeters: 10000)
        request.resultTypes = .pointOfInterest
        if #available(iOS 18.0, *) { request.regionPriority = .required }
        return MKLocalSearch(request: request)
    }

    private static func place(from item: MKMapItem) -> [String: Any]? {
        guard !item.isCurrentLocation, let name = item.name else { return nil }
        let coordinate: CLLocationCoordinate2D
        let address: String
        if #available(iOS 26.0, *) {
            coordinate = item.location.coordinate
            address = item.address?.shortAddress ?? item.address?.fullAddress ?? ""
        } else {
            let placemark = item.placemark
            coordinate = placemark.coordinate
            let street = [placemark.subThoroughfare, placemark.thoroughfare].compactMap { $0 }.joined(separator: " ")
            let city = [placemark.locality, placemark.administrativeArea].compactMap { $0 }.joined(separator: ", ")
            address = [street, city].filter { !$0.isEmpty }.joined(separator: ", ")
        }
        guard CLLocationCoordinate2DIsValid(coordinate) else { return nil }
        return ["name": name, "address": address, "latitude": coordinate.latitude, "longitude": coordinate.longitude]
    }
}
