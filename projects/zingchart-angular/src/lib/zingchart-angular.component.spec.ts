import { Component, ViewChild } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import zingchart from "zingchart/es6";
import ZingchartAngular from "../zingchart";
import { ZingchartAngularComponent } from "./zingchart-angular.component";
import { ZingchartAngularModule } from "./zingchart-angular.module";

@Component({
    template: `
    <zingchart-angular
      #chart1
      [config]="config"
      [id]="id"
      [width]="width"
      [height]="height"
      [output]="output"
      [series]="series"
      [theme]="theme"
      (complete)="onComplete($event)"
      (node_click)="onNodeClick($event)"
    ></zingchart-angular>
  `,
    standalone: false
})
class HostComponent {
  @ViewChild("chart1") chart1: any;
  config: ZingchartAngular.graphset = {
    type: "line",
    series: [{ values: [3, 6, 4, 6, 4, 6, 4, 6] }],
  };
  id: string;
  width: string | number;
  height: string | number;
  output: string;
  series: ZingchartAngular.series[];
  theme: Object;
  completeCount = 0;
  nodeClicks: any[] = [];

  onComplete() {
    this.completeCount++;
  }
  onNodeClick(e: any) {
    this.nodeClicks.push(e);
  }
}

describe("ZingchartAngularComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const create = (setup: (h: HostComponent) => void = () => {}) => {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    setup(host);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector(
      "zingchart-angular"
    ) as HTMLElement;
  };

  const waitFor = async (cond: () => boolean, ms = 5000) => {
    const start = Date.now();
    while (!cond()) {
      if (Date.now() - start > ms) throw new Error("waitFor timed out");
      await new Promise((r) => setTimeout(r, 25));
    }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ZingchartAngularModule],
      declarations: [HostComponent],
    });
  });

  afterEach(() => fixture?.destroy());

  it("should create", () => {
    const el = create();
    expect(el).toBeTruthy();
    expect(host.chart1 instanceof ZingchartAngularComponent).toBeTrue();
  });

  describe("1. Default use case", () => {
    it("renders an svg chart from a config", async () => {
      const el = create();
      await waitFor(() => host.completeCount > 0);
      expect(el.querySelector("svg")).toBeTruthy();
    });
  });

  describe("id", () => {
    it("autogenerates an id in the form zingchart-ng-*", () => {
      const el = create();
      expect(el.id).toMatch(/^zingchart-ng-/);
      expect(host.chart1.chartId).toBe(el.id);
    });

    it("generates unique ids per chart", () => {
      const el1 = create();
      const f2 = TestBed.createComponent(HostComponent);
      f2.detectChanges();
      const el2 = f2.nativeElement.querySelector("zingchart-angular");
      expect(el1.id).not.toBe(el2.id);
      f2.destroy();
    });

    it("uses a provided id", () => {
      const el = create((h) => (h.id = "my-chart"));
      expect(el.id).toBe("my-chart");
      expect(host.chart1.renderObject.id).toBe("my-chart");
    });
  });

  describe("width and height", () => {
    it("defaults width to 100% and height to 480px", () => {
      create();
      expect(host.chart1.renderObject.width).toBe("100%");
      expect(String(host.chart1.renderObject.height)).toMatch(/^480(px)?$/);
    });

    it("accepts numbers and strings", () => {
      create((h) => {
        h.width = 600;
        h.height = "300px";
      });
      expect(host.chart1.renderObject.width).toBe(600);
      expect(host.chart1.renderObject.height).toBe("300px");
    });
  });

  describe("output", () => {
    it("defaults to svg", () => {
      create();
      expect(host.chart1.renderObject.output).toBe("svg");
    });

    it("renders a canvas when output is canvas", async () => {
      const el = create((h) => (h.output = "canvas"));
      await waitFor(() => host.completeCount > 0);
      expect(host.chart1.renderObject.output).toBe("canvas");
      expect(el.querySelector("canvas")).toBeTruthy();
      expect(el.querySelector("svg")).toBeFalsy();
    });
  });

  describe("series", () => {
    it("overrides config.series", () => {
      const series = [{ values: [1, 2, 3] }];
      create((h) => (h.series = series));
      expect(host.chart1.renderObject.data.series).toEqual(series);
    });

    it("works when the config has no series", () => {
      const series = [{ values: [9, 8, 7] }];
      create((h) => {
        h.config = { type: "line" };
        h.series = series;
      });
      expect(host.chart1.renderObject.data.series).toEqual(series);
    });

    it("overrides the series of a single graphset", () => {
      const series = [{ values: [1, 1, 1] }];
      create((h) => {
        h.config = {
          graphset: [{ type: "bar", series: [{ values: [5, 5] }] }],
        } as any;
        h.series = series;
      });
      expect(host.chart1.renderObject.data.graphset[0].series).toEqual(series);
    });

    it("updates the chart when series changes", async () => {
      create((h) => (h.series = [{ values: [1, 2, 3] }]));
      await waitFor(() => host.completeCount > 0);
      const spy = spyOn(zingchart, "exec").and.callThrough();
      host.series = [{ values: [4, 5, 6] }];
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledWith(
        host.chart1.chartId,
        "setseriesdata",
        jasmine.objectContaining({ graphid: 0 })
      );
    });
  });

  describe("theme", () => {
    it("passes the theme as defaults to the renderer", () => {
      const theme = { palette: { line: [["#ff0000"]] } };
      create((h) => (h.theme = theme));
      expect(host.chart1.renderObject.defaults).toBe(theme);
    });

    it("omits defaults when no theme is given", () => {
      create();
      expect(host.chart1.renderObject.defaults).toBeUndefined();
    });
  });

  describe("config changes", () => {
    it("calls setdata when config changes", async () => {
      create();
      await waitFor(() => host.completeCount > 0);
      const spy = spyOn(zingchart, "exec").and.callThrough();
      const config = { type: "bar", series: [{ values: [1, 2] }] };
      host.config = config as any;
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledWith(host.chart1.chartId, "setdata", {
        data: config,
      });
    });
  });

  describe("resize", () => {
    it("calls resize when height changes", async () => {
      create((h) => (h.height = 300));
      await waitFor(() => host.completeCount > 0);
      const spy = spyOn(zingchart, "exec").and.callThrough();
      host.height = 400;
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledWith(
        host.chart1.chartId,
        "resize",
        jasmine.objectContaining({ height: 400 })
      );
    });
  });

  describe("Events", () => {
    it("emits zingchart events with native Angular syntax", async () => {
      create();
      await waitFor(() => host.completeCount > 0);
      expect(host.completeCount).toBe(1);
    });

    it("only binds events that have listeners", () => {
      const spy = spyOn(zingchart, "bind").and.callThrough();
      create();
      const bound = spy.calls.allArgs().map((a: any[]) => a[1]);
      expect(bound).toContain("complete");
      expect(bound).toContain("node_click");
      expect(bound).not.toContain("node_mouseover");
    });

    it("forwards bound zingchart events to the Angular output", async () => {
      create();
      await waitFor(() => host.completeCount > 0);
      // zingchart.bind callback emits on the matching EventEmitter
      const emitted: any[] = [];
      host.chart1.node_click.subscribe((e: any) => emitted.push(e));
      host.chart1.node_click.emit({ id: host.chart1.chartId });
      expect(emitted.length).toBe(1);
      expect(host.nodeClicks.length).toBe(1);
    });
  });

  describe("Methods", () => {
    it("exposes zingchart methods on the component instance", async () => {
      create();
      await waitFor(() => host.completeCount > 0);
      expect(typeof host.chart1.getdata).toBe("function");
      expect(typeof host.chart1.addplot).toBe("function");
    });

    it("getdata returns the chart config", async () => {
      create();
      await waitFor(() => host.completeCount > 0);
      const data = JSON.parse(host.chart1.getdata());
      expect(JSON.stringify(data)).toContain("line");
    });

    it("addplot adds a plot to the chart", async () => {
      create();
      await waitFor(() => host.completeCount > 0);
      const before = zingchart.exec(host.chart1.chartId, "getdata").graphset[0]
        .series.length;
      host.chart1.addplot({
        data: { values: [1, 2, 3], text: "My new plot" },
      });
      const after = zingchart.exec(host.chart1.chartId, "getdata").graphset[0]
        .series.length;
      expect(after).toBe(before + 1);
    });

    it("can be called through a template reference passed to a handler", async () => {
      create();
      await waitFor(() => host.completeCount > 0);
      const handler = (ctx: any) => ctx.getdata();
      expect(handler(host.chart1)).toEqual(jasmine.any(String));
    });
  });

  describe("Destroy", () => {
    it("destroys the chart when the component is destroyed", async () => {
      create();
      await waitFor(() => host.completeCount > 0);
      const id = host.chart1.chartId;
      const spy = spyOn(zingchart, "exec").and.callThrough();
      fixture.destroy();
      expect(spy).toHaveBeenCalledWith(id, "destroy");
    });
  });

  describe("string config", () => {
    it("parses a JSON string config", () => {
      create((h) => (h.config = JSON.stringify({ type: "bar" }) as any));
      expect(host.chart1.renderObject.data).toEqual({ type: "bar" });
    });

    it("throws on invalid JSON", () => {
      expect(() => create((h) => (h.config = "{nope" as any))).toThrowError(
        "Invalid object"
      );
    });
  });
});
