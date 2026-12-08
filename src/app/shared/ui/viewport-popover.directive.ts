import { AfterViewInit, DestroyRef, Directive, ElementRef, Input, NgZone, inject } from '@angular/core';

@Directive({ selector: '[acViewportPopover]', standalone: true })
export class AcViewportPopoverDirective implements AfterViewInit {
  @Input('acViewportPopover') anchor: HTMLElement | null = null;
  @Input() popoverPreferredSide: 'top' | 'bottom' = 'bottom';
  @Input() popoverMinimumWidth = 260;
  @Input() popoverMaximumHeight = 260;
  @Input() popoverMatchAnchorWidth = true;

  private readonly panel = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);

  ngAfterViewInit(): void {
    const anchor = this.anchor;
    const view = this.panel.ownerDocument.defaultView;
    if (!anchor || !view) return;

    this.zone.runOutsideAngular(() => {
      const panel = this.panel;
      if (typeof panel.showPopover === 'function') {
        panel.setAttribute('popover', 'manual');
        panel.showPopover();
      }
      Object.assign(panel.style, {
        position: 'fixed', inset: 'auto', margin: '0', minWidth: '0',
        boxSizing: 'border-box', overflowY: 'auto', overscrollBehaviorY: 'contain', animation: 'none'
      });

      const viewport = view.visualViewport;
      let frame: number | null = null;
      let anchorVisible = true;
      const reposition = () => {
        frame = null;
        const rect = anchor.getBoundingClientRect();
        const margin = 8;
        const gap = 5;
        const top = (viewport?.offsetTop ?? 0) + margin;
        const left = (viewport?.offsetLeft ?? 0) + margin;
        const bottom = top + (viewport?.height ?? view.innerHeight) - 2 * margin;
        const right = left + (viewport?.width ?? view.innerWidth) - 2 * margin;
        const above = Math.max(0, rect.top - top - gap);
        const below = Math.max(0, bottom - rect.bottom - gap);
        const visible = anchorVisible && rect.bottom > top && rect.top < bottom && rect.right > left && rect.left < right;
        panel.style.visibility = visible ? 'visible' : 'hidden';
        if (!visible) return;

        const width = Math.min(right - left, Math.max(this.popoverMinimumWidth, this.popoverMatchAnchorWidth ? rect.width : 0));
        panel.style.width = `${width}px`;
        panel.style.left = `${Math.max(left, Math.min(rect.left, right - width))}px`;

        const desiredHeight = Math.min(this.popoverMaximumHeight, panel.scrollHeight + panel.offsetHeight - panel.clientHeight);
        const prefersTop = this.popoverPreferredSide === 'top';
        const preferredRoom = prefersTop ? above : below;
        const otherRoom = prefersTop ? below : above;
        const opensAbove = preferredRoom >= desiredHeight || preferredRoom >= otherRoom ? prefersTop : !prefersTop;
        panel.style.maxHeight = `${Math.min(this.popoverMaximumHeight, opensAbove ? above : below)}px`;
        panel.style.top = opensAbove ? 'auto' : `${rect.bottom + gap}px`;
        panel.style.bottom = opensAbove ? `${view.innerHeight - rect.top + gap}px` : 'auto';
      };
      const schedule = () => {
        if (frame === null) frame = view.requestAnimationFrame(reposition);
      };
      const resize = new ResizeObserver(schedule);
      resize.observe(anchor);
      resize.observe(panel);
      const intersection = new IntersectionObserver(([entry]) => {
        anchorVisible = entry.isIntersecting;
        schedule();
      });
      intersection.observe(anchor);

      view.addEventListener('resize', schedule);
      view.addEventListener('scroll', schedule, true);
      viewport?.addEventListener('resize', schedule);
      viewport?.addEventListener('scroll', schedule);
      reposition();

      this.destroyRef.onDestroy(() => {
        if (frame !== null) view.cancelAnimationFrame(frame);
        resize.disconnect();
        intersection.disconnect();
        view.removeEventListener('resize', schedule);
        view.removeEventListener('scroll', schedule, true);
        viewport?.removeEventListener('resize', schedule);
        viewport?.removeEventListener('scroll', schedule);
        if (panel.hasAttribute('popover') && panel.matches(':popover-open')) panel.hidePopover();
      });
    });
  }
}
