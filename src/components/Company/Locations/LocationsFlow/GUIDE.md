<!-- Partner-facing guide content, published to the SDK docs site. -->

# LocationsFlow

## Step flow <!-- slot: appendix -->

`LocationsFlow` centers on `LocationsList` as its hub. Adding an address (`company/location/add`) or choosing one to edit (`company/location/edit`) opens `LocationForm`. Saving (`company/location/add/done`, `company/location/edit/done`) or cancelling (`cancel`) returns to the list.

```mermaid
flowchart LR
  start@{ shape: sm-circ } --> LocationsList
  LocationsList -->|"company/location/add<br/>company/location/edit"| LocationForm
  LocationForm -->|"company/location/add/done<br/>company/location/edit/done<br/>cancel"| LocationsList
```

The flow has no terminal step. A save keeps the list open, since a company usually adds several addresses in one visit, and the list has no Continue button, so the surface hosting the flow supplies the way out. Unmount it when you no longer need it.

Each save also raises `company/management/locations/updated` alongside the event the form raises, so a surface that wants to react to "something changed" can listen for one event instead of two.
