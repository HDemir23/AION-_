import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Card, CardHeader, CardTitle, CardBody, CardFooter } from '@/components/ui/Card';

describe('Card Component', () => {
  it('should render card', () => {
    render(<Card>Card Content</Card>);
    const card = screen.getByText('Card Content');
    expect(card).toBeInTheDocument();
  });

  it('should render card with header', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Card Title</CardTitle>
        </CardHeader>
      </Card>
    );
    expect(screen.getByText('Card Title')).toBeInTheDocument();
  });

  it('should render card with body', () => {
    render(
      <Card>
        <CardBody>Card Body Content</CardBody>
      </Card>
    );
    expect(screen.getByText('Card Body Content')).toBeInTheDocument();
  });

  it('should render card with footer', () => {
    render(
      <Card>
        <CardFooter>Card Footer Content</CardFooter>
      </Card>
    );
    expect(screen.getByText('Card Footer Content')).toBeInTheDocument();
  });

  it('should render card with all sections', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Full Card</CardTitle>
        </CardHeader>
        <CardBody>Body Content</CardBody>
        <CardFooter>Footer Content</CardFooter>
      </Card>
    );
    expect(screen.getByText('Full Card')).toBeInTheDocument();
    expect(screen.getByText('Body Content')).toBeInTheDocument();
    expect(screen.getByText('Footer Content')).toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const { container } = render(
      <Card className="custom-class">Custom Card</Card>
    );
    expect(container.firstChild).toHaveClass('custom-class');
  });
});
