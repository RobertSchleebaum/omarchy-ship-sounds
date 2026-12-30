import QtQuick
import Quickshell.Io
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "label.js" as Label

// Click for the ships and the volume, right-click for on/off, wheel for volume.
BarWidget {
  id: root
  moduleName: "robert.ship-sounds"
  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  readonly property var service: bar && bar.shell && typeof bar.shell.serviceFor === "function"
    ? bar.shell.serviceFor(moduleName) : null
  readonly property bool playing: service ? service.playing : false
  readonly property string ship: service ? service.ship : "freighter"
  readonly property int level: service ? service.level : 60
  readonly property int beat: service ? service.beat : 0
  readonly property int beatLevel: service ? service.beatLevel : 60
  readonly property var clips: service ? service.clips : []
  readonly property bool ownFile: ship.indexOf("file:") === 0
  property bool popupOpen: false
  property bool aboutOpen: false
  onPopupOpenChanged: if (popupOpen) { aboutOpen = false; page.contentY = 0; if (service) service.scan() }
  onAboutOpenChanged: page.contentY = 0
  // Vehicle names are proper names, the same in every language.
  readonly property var nasa: [
    { ship: "iss", name: "International Space Station", about: "nasa.computed" },
    { ship: "shuttle", name: "Space Shuttle", about: "nasa.recorded" },
    { ship: "sls", name: "Space Launch System", about: "nasa.recorded" },
    { ship: "perseverance", name: "Perseverance", about: "nasa.recorded" },
    { ship: "voyager", name: "Voyager", about: "nasa.radio" },
    { ship: "cassini", name: "Cassini", about: "nasa.radio" },
    { ship: "juno", name: "Juno", about: "nasa.radio" },
    { ship: "vanallen", name: "Van Allen Probes", about: "nasa.radio" },
    { ship: "kepler", name: "Kepler", about: "nasa.star" },
    { ship: "sofia", name: "SOFIA", about: "nasa.recorded" }
  ]
  function shipLabel(name) {
    if (name.indexOf("file:") === 0) return Label.clean(name.slice(5))
    for (const v of nasa) if (v.ship === name) return v.name
    return strings.t("ship." + name)
  }
  function press(name) {
    if (!service) return
    if (playing && ship === name) service.stop()
    else service.play(name)
  }
  function close() { popupOpen = false }
  // The folder is made first, so the button works before anything is in it.
  function openFolder() {
    if (!service) return
    Util.execArgv(["sh", "-c", 'mkdir -p -- "$1" && exec xdg-open "$1"', "sh", service.clipFolder])
    close()
  }
  readonly property string source: "github.com/RobertSchleebaum/omarchy-ship-sounds"
  function openSource() {
    Util.execArgv(["omarchy-launch-browser", "https://" + source])
    close()
  }

  property string version: ""
  FileView {
    path: decodeURIComponent(String(Qt.resolvedUrl("manifest.json")).replace(/^file:\/\//, ""))
    onLoaded: try { root.version = String(JSON.parse(text()).version) } catch (e) {}
  }

  Translations { id: strings; directory: Qt.resolvedUrl("i18n") }

  WidgetButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: root.playing ? "\u{F14DE}" : "\u{F13AF}"
    dimmed: !root.playing
    tooltipText: root.playing ? strings.t("tooltip.on").arg(root.shipLabel(root.ship)) : strings.t("tooltip.off")
    onPressed: function(mouseButton) {
      if (mouseButton === Qt.RightButton) { if (root.service) root.service.toggle() }
      else root.popupOpen = !root.popupOpen
    }
    onWheelMoved: function(delta) { if (root.service) root.service.setLevel(root.level + (delta > 0 ? 5 : -5)) }
  }

  PopupCard {
    id: popup
    anchorItem: root
    bar: root.bar
    owner: root
    open: root.popupOpen
    contentWidth: popup.fittedContentWidth(Style.space(330))
    contentHeight: popup.fittedContentHeight(root.aboutOpen ? about.implicitHeight : column.implicitHeight)

    // Scrolls where the screen is too low for everything.
    Flickable {
      id: page
      anchors.fill: parent
      contentHeight: (root.aboutOpen ? about : column).implicitHeight
      interactive: contentHeight > height + 1
      clip: interactive
      boundsBehavior: Flickable.StopAtBounds
      onContentHeightChanged: returnToBounds()

      Column {
        id: column
        visible: !root.aboutOpen
        width: parent.width
        spacing: Style.space(10)

        Item {
          width: parent.width
          height: aboutLink.implicitHeight
          Text {
            anchors.left: parent.left
            anchors.right: aboutLink.left
            anchors.verticalCenter: parent.verticalCenter
            elide: Text.ElideRight
            textFormat: Text.PlainText
            text: strings.t("title")
            color: Commons.Color.popups.text
            font.family: Style.font.family
            font.pixelSize: Style.font.subtitle
            font.bold: true
          }
          Button {
            id: aboutLink
            anchors.right: parent.right
            foreground: Commons.Color.popups.text
            iconText: "\u{F02FD}"
            text: strings.t("about.title")
            onClicked: root.aboutOpen = true
          }
        }

        ShipWire {
          width: parent.width
          height: Style.space(190)
          ship: root.ship
          turning: root.popupOpen && !root.aboutOpen
          fillColor: Commons.Color.popups.background
          lineColor: root.playing ? Commons.Color.accent : Commons.Color.popups.text
        }

        Text {
          textFormat: Text.PlainText
          text: strings.t("nasa.title")
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.body
          font.bold: true
        }
        ListView {
          width: parent.width
          height: Math.min(contentHeight, Style.space(188))   // cuts through a row, so it is seen to scroll
          clip: true
          spacing: Style.space(6)
          boundsBehavior: Flickable.StopAtBounds
          model: root.nasa
          delegate: Column {
            id: craft
            required property var modelData
            readonly property bool on: root.playing && root.ship === modelData.ship
            width: ListView.view.width
            spacing: Style.space(3)
            Button {
              width: parent.width
              leftAlign: true
              bordered: true
              selected: craft.on
              foreground: Commons.Color.popups.text
              iconText: craft.on ? "\u{F04DB}" : "\u{F040A}"
              text: craft.modelData.name
              onClicked: root.press(craft.modelData.ship)
            }
            Text {
              width: parent.width
              textFormat: Text.PlainText
              text: strings.t(craft.modelData.about)
              wrapMode: Text.WordWrap
              color: Commons.Color.popups.text
              opacity: 0.65
              font.family: Style.font.family
              font.pixelSize: Style.font.caption
            }
          }
        }

        Text {
          textFormat: Text.PlainText
          text: strings.t("ship.title")
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.body
          font.bold: true
        }
        Repeater {
          model: ["freighter", "cruiser", "runner", "surveyor", "hive", "moonshell", "ring", "tug"]
          Column {
            id: row
            required property string modelData
            readonly property bool on: root.playing && root.ship === modelData
            width: column.width
            spacing: Style.space(3)

            Button {
              width: parent.width
              leftAlign: true
              bordered: true
              selected: row.on
              foreground: Commons.Color.popups.text
              iconText: row.on ? "\u{F04DB}" : "\u{F040A}"
              text: strings.t("ship." + row.modelData)
              onClicked: root.press(row.modelData)
            }
            Text {
              width: parent.width
              textFormat: Text.PlainText
              text: strings.t("ship." + row.modelData + ".about")
              wrapMode: Text.WordWrap
              color: Commons.Color.popups.text
              opacity: 0.65
              font.family: Style.font.family
              font.pixelSize: Style.font.caption
            }
          }
        }

        Text {
          textFormat: Text.PlainText
          text: strings.t("own.title")
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.body
          font.bold: true
        }
        ListView {
          visible: count > 0
          width: parent.width
          height: Math.min(contentHeight, Style.space(140))
          clip: true
          spacing: Style.space(4)
          boundsBehavior: Flickable.StopAtBounds
          model: root.clips
          delegate: Button {
            required property string modelData
            readonly property bool on: root.playing && root.ship === "file:" + modelData
            width: ListView.view.width
            leftAlign: true
            bordered: true
            selected: on
            foreground: Commons.Color.popups.text
            iconText: on ? "\u{F04DB}" : "\u{F040A}"
            text: Label.clean(modelData)
            onClicked: root.press("file:" + modelData)
          }
        }
        Text {
          visible: root.clips.length === 0
          width: parent.width
          textFormat: Text.PlainText
          text: strings.t("own.hint").arg("\u2066~/.local/share/raumschiff\u2069")   // kept left-to-right inside any language
          wrapMode: Text.Wrap
          color: Commons.Color.popups.text
          opacity: 0.65
          font.family: Style.font.family
          font.pixelSize: Style.font.caption
        }
        Button {
          width: parent.width
          leftAlign: true
          bordered: true
          foreground: Commons.Color.popups.text
          iconText: "\u{F0770}"
          text: strings.t("own.open")
          onClicked: root.openFolder()
        }

        Item {
          width: parent.width
          height: volumeLabel.implicitHeight
          Text {
            id: volumeLabel
            anchors.left: parent.left
            textFormat: Text.PlainText
            text: strings.t("volume")
            color: Commons.Color.popups.text
            font.family: Style.font.family
            font.pixelSize: Style.font.body
          }
          Text {
            anchors.right: parent.right
            textFormat: Text.PlainText
            text: Commons.I18n.formatNumber(root.level) + " %"
            color: Commons.Color.popups.text
            font.family: Style.font.family
            font.pixelSize: Style.font.body
          }
        }
        PanelSlider {
          width: parent.width
          bar: root.bar
          maximum: 100
          step: 5
          integer: true
          value: root.level
          onMoved: function(value) { if (root.service) root.service.setLevel(value) }
        }

        Text {
          textFormat: Text.PlainText
          text: strings.t("beat.title")
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.body
          font.bold: true
        }
        Row {
          id: beatRow
          width: parent.width
          spacing: Style.space(4)
          Repeater {
            model: [0, 3, 6, 10, 16]
            Button {
              required property int modelData
              width: (beatRow.width - 4 * beatRow.spacing) / 5
              horizontalPadding: Style.space(4)
              bordered: true
              selected: root.beat === modelData
              foreground: Commons.Color.popups.text
              text: modelData === 0 ? strings.t("beat.off") : Commons.I18n.formatNumber(modelData) + " Hz"
              onClicked: if (root.service) root.service.setBeat(modelData)
            }
          }
        }
        Text {
          width: parent.width
          textFormat: Text.PlainText
          text: strings.t("beat.hint")
          wrapMode: Text.WordWrap
          color: Commons.Color.popups.text
          opacity: 0.65
          font.family: Style.font.family
          font.pixelSize: Style.font.caption
        }
        Item {
          visible: root.beat > 0
          width: parent.width
          height: strengthLabel.implicitHeight
          Text {
            id: strengthLabel
            anchors.left: parent.left
            textFormat: Text.PlainText
            text: strings.t("beat.strength")
            color: Commons.Color.popups.text
            font.family: Style.font.family
            font.pixelSize: Style.font.body
          }
          Text {
            anchors.right: parent.right
            textFormat: Text.PlainText
            text: Commons.I18n.formatNumber(root.beatLevel) + " %"
            color: Commons.Color.popups.text
            font.family: Style.font.family
            font.pixelSize: Style.font.body
          }
        }
        PanelSlider {
          visible: root.beat > 0
          width: parent.width
          bar: root.bar
          maximum: 100
          step: 5
          integer: true
          value: root.beatLevel
          onMoved: function(value) { if (root.service) root.service.setBeatLevel(value) }
        }

        Text {
          visible: root.service ? root.service.failed : false
          width: parent.width
          textFormat: Text.PlainText
          text: strings.t(root.ownFile ? "error.file" : "error")
          wrapMode: Text.WordWrap
          color: Commons.Color.urgent
          font.family: Style.font.family
          font.pixelSize: Style.font.body
        }
      }

      Column {
        id: about
        visible: root.aboutOpen
        width: parent.width
        spacing: Style.space(12)

        Button {
          foreground: Commons.Color.popups.text
          iconText: Commons.I18n.rightToLeft ? "\u{F0054}" : "\u{F004D}"
          text: strings.t("back")
          onClicked: root.aboutOpen = false
        }
        ShipWire {
          width: parent.width
          height: Style.space(190)
          ship: root.ship
          turning: root.popupOpen && root.aboutOpen
          fillColor: Commons.Color.popups.background
          lineColor: Commons.Color.accent
        }
        Text {
          width: parent.width
          textFormat: Text.PlainText
          text: strings.t("title")
          wrapMode: Text.Wrap
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.subtitle
          font.bold: true
        }
        Text {
          width: parent.width
          textFormat: Text.PlainText
          text: strings.t("about.version").arg(root.version) + " · RobertSchleebaum"
          wrapMode: Text.Wrap
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.caption
          opacity: 0.65
        }
        Text {
          width: parent.width
          textFormat: Text.PlainText
          text: strings.t("about.text")
          wrapMode: Text.Wrap
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.body
        }
        Text {
          width: parent.width
          textFormat: Text.PlainText
          text: strings.t("about.licence")
          wrapMode: Text.Wrap
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.body
        }
        Text {
          width: parent.width
          textFormat: Text.PlainText
          text: strings.t("about.nasa")
          wrapMode: Text.Wrap
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.body
        }
        Button {
          width: parent.width
          leftAlign: true
          bordered: true
          foreground: Commons.Color.popups.text
          iconText: "\u{F02A4}"
          text: "GitHub"
          onClicked: root.openSource()
        }
        Text {
          width: parent.width
          textFormat: Text.PlainText
          text: root.source
          wrapMode: Text.Wrap
          color: Commons.Color.popups.text
          font.family: Style.font.family
          font.pixelSize: Style.font.caption
          opacity: 0.65
        }
      }
    }
  }
}
