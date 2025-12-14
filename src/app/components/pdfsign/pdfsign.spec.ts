import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Pdfsign } from './pdfsign';

describe('Pdfsign', () => {
  let component: Pdfsign;
  let fixture: ComponentFixture<Pdfsign>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Pdfsign]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Pdfsign);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
