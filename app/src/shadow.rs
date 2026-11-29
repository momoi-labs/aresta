#[cxx_qt::bridge]
pub mod qobject {
    unsafe extern "C++" {
        include!(<QtQuick/QQuickPaintedItem>);
        type QQuickPaintedItem;
        include!("cxx-qt-lib/qpainter.h");
        type QPainter = cxx_qt_lib::QPainter;
        include!("cxx-qt-lib/qsizef.h");
        type QSizeF = cxx_qt_lib::QSizeF;
    }

    unsafe extern "RustQt" {
        #[qobject]
        #[base = QQuickPaintedItem]
        #[qml_element]
        #[qproperty(f64, reach)]
        #[qproperty(f64, corner)]
        #[qproperty(f64, power)]
        #[qproperty(f64, strength)]
        #[qproperty(f64, margin)]
        #[qproperty(f64, offset)]
        #[qproperty(f64, inner)]
        #[qproperty(f64, falloff)]
        type WindowShadow = super::WindowShadowRust;

        #[cxx_override]
        unsafe fn paint(self: Pin<&mut Self>, painter: *mut QPainter);

        #[inherit]
        fn size(&self) -> QSizeF;

        #[inherit]
        fn update(self: Pin<&mut Self>);
    }

    impl cxx_qt::Initialize for WindowShadow {}
}

use core::pin::Pin;
use cxx_qt_lib::{QImage, QImageFormat, QPainterRenderHint, QRect};

#[derive(Default)]
pub struct WindowShadowRust {
    reach: f64,
    corner: f64,
    power: f64,
    strength: f64,
    margin: f64,
    offset: f64,
    inner: f64,
    falloff: f64,
}

impl cxx_qt::Initialize for qobject::WindowShadow {
    fn initialize(mut self: Pin<&mut Self>) {
        self.as_mut()
            .on_reach_changed(|item| item.update())
            .release();
        self.as_mut()
            .on_corner_changed(|item| item.update())
            .release();
        self.as_mut()
            .on_power_changed(|item| item.update())
            .release();
        self.as_mut()
            .on_strength_changed(|item| item.update())
            .release();
        self.as_mut()
            .on_margin_changed(|item| item.update())
            .release();
        self.as_mut()
            .on_offset_changed(|item| item.update())
            .release();
        self.as_mut()
            .on_inner_changed(|item| item.update())
            .release();
        self.as_mut()
            .on_falloff_changed(|item| item.update())
            .release();
    }
}

impl qobject::WindowShadow {
    unsafe fn paint(self: Pin<&mut Self>, painter: *mut qobject::QPainter) {
        let Some(painter) = (unsafe { painter.as_mut() }) else {
            return;
        };
        let size = self.size();
        let wide = (size.width() + 0.5).floor() as i32;
        let tall = (size.height() + 0.5).floor() as i32;
        if wide < 1 || tall < 1 {
            return;
        }
        let pixels = match self.falloff > 0.0 {
            true => stock(wide as usize, tall as usize, &self),
            false => alpha(wide as usize, tall as usize, &self),
        };
        let image =
            unsafe { QImage::from_raw_bytes(pixels, wide, tall, QImageFormat::Format_ARGB32) };
        let mut painter = unsafe { Pin::new_unchecked(painter) };
        painter
            .as_mut()
            .set_render_hint(QPainterRenderHint::SmoothPixmapTransform, true);
        painter.draw_image(&QRect::new(0, 0, wide, tall), &image);
    }
}

fn erf(x: f64) -> f64 {
    let a = x.abs();
    let t = 1.0 / (1.0 + 0.3275911 * a);
    let y = 1.0
        - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t
            + 0.254829592)
            * t
            * (-a * a).exp();
    if x < 0.0 { -y } else { y }
}

fn span(from: f64, to: f64, at: f64, sigma: f64) -> f64 {
    let scale = std::f64::consts::FRAC_1_SQRT_2 / sigma;
    0.5 * (erf((to - at) * scale) - erf((from - at) * scale))
}

fn stock(wide: usize, tall: usize, shape: &WindowShadowRust) -> Vec<u8> {
    let (width, height) = (wide as f64, tall as f64);
    let range = shape.reach.max(0.001);
    let power = shape.power.max(1.0);
    let radius = range + shape.corner;
    let left = shape.margin + shape.inner;
    let right = width - shape.margin - shape.inner;
    let top = shape.margin - shape.offset + shape.inner;
    let bottom = height - shape.margin - shape.offset - shape.inner;
    let mut pixels = vec![0; wide * tall * 4];
    for y in 0..tall {
        for x in 0..wide {
            let (across, down) = (x as f64 + 0.5, y as f64 + 0.5);
            if across >= left && across < right && down >= top && down < bottom {
                continue;
            }
            let side = (radius - across).max(across - width + radius);
            let level = (radius - down).max(down - height + radius);
            let cover = match side > 0.0 && level > 0.0 {
                true => {
                    let distance = (side.powf(power) + level.powf(power)).powf(1.0 / power);
                    ((radius - distance) / range).clamp(0.0, 1.0)
                }
                false => (across.min(width - across).min(down).min(height - down) / range).min(1.0),
            };
            pixels[(y * wide + x) * 4 + 3] =
                (255.0 * shape.strength * cover.powf(shape.falloff) + 0.5).floor() as u8;
        }
    }
    pixels
}

fn alpha(wide: usize, tall: usize, shape: &WindowShadowRust) -> Vec<u8> {
    let (width, height) = (wide as f64, tall as f64);
    let sigma = (shape.reach / 3.0).max(0.001);
    let extent_x = (width / 2.0 - shape.reach).max(0.0);
    let extent_y = (height / 2.0 - shape.reach).max(0.0);
    let radius = shape.corner.min(extent_x).min(extent_y);
    let flat_x = extent_x - radius;
    let flat_y = extent_y - radius;
    let power = shape.power.max(1.0);
    let falloff = 0.5 / (sigma * sigma);
    let count = match radius > 0.0 {
        true => (1.5 * radius / sigma).ceil().clamp(12.0, 128.0) as usize,
        false => 0,
    };
    let nodes = count as f64;
    let reach = 3.5 * sigma;
    let mut near_x = vec![false; wide];
    let mut near_y = vec![false; tall];
    let mut columns = vec![0.0; wide * (2 + count)];
    let mut rows = vec![0.0; tall * (2 + count)];
    for x in 0..wide {
        let at = x as f64 + 0.5 - width / 2.0;
        columns[x] = span(-extent_x, extent_x, at, sigma);
        columns[wide + x] = span(-flat_x, flat_x, at, sigma);
        near_x[x] = at.abs() >= flat_x - reach;
        for node in 0..count {
            let across =
                radius * (1.0 - ((node as f64 + 0.5) / nodes).powf(power)).powf(1.0 / power);
            columns[(2 + node) * wide + x] = span(flat_x, flat_x + across, at, sigma)
                + span(-flat_x - across, -flat_x, at, sigma);
        }
    }
    for y in 0..tall {
        let at = y as f64 + 0.5 - height / 2.0;
        rows[y] = span(-flat_y, flat_y, at, sigma);
        rows[tall + y] = span(flat_y, extent_y, at, sigma) + span(-extent_y, -flat_y, at, sigma);
        near_y[y] = at.abs() >= flat_y - reach;
        for node in 0..count {
            let step = radius * (node as f64 + 0.5) / nodes;
            let lower = at - flat_y - step;
            let upper = at + flat_y + step;
            rows[(2 + node) * tall + y] = radius * 0.39894228 / sigma / nodes
                * ((-lower * lower * falloff).exp() + (-upper * upper * falloff).exp());
        }
    }
    let left = shape.margin + shape.inner;
    let right = width - shape.margin - shape.inner;
    let top = shape.margin - shape.offset + shape.inner;
    let bottom = height - shape.margin - shape.offset - shape.inner;
    let strength = 2.0 * shape.strength;
    let mut pixels = vec![0; wide * tall * 4];
    for y in 0..tall {
        for x in 0..wide {
            let (across, down) = (x as f64, y as f64);
            if across >= left && across < right && down >= top && down < bottom {
                continue;
            }
            let mut cover = columns[x] * rows[y] + columns[wide + x] * rows[tall + y];
            if near_x[x] && near_y[y] {
                for node in 2..2 + count {
                    cover += columns[node * wide + x] * rows[node * tall + y];
                }
            }
            pixels[(y * wide + x) * 4 + 3] =
                (255.0 * (strength * cover).min(1.0) + 0.5).floor() as u8;
        }
    }
    pixels
}
