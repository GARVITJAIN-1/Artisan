'use client';

import { useState, useTransition } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { createMultipleTodosAction, getAiTaskSuggestions } from '@/lib/actions';
import type { Todo } from '@/lib/definitions';
import { Checkbox } from '@/components/ui/checkbox';

interface NewTaskFormProps {
  onTaskCreated: (tasks: Todo[]) => void;
}

export default function NewTaskForm({ onTaskCreated }: NewTaskFormProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [orderDetails, setOrderDetails] = useState('');
  const [deadline, setDeadline] = useState('');
  const [isPending, startTransition] = useTransition();

  const handleGenerateSuggestions = async () => {
    setSuggestions([]);
    setSelectedTasks([]);
    setIsLoadingSuggestions(true);
    try {
      const generated = await getAiTaskSuggestions(customerName, orderDetails);
      if (generated.length === 0) {
        alert('The AI could not generate any tasks for this order.');
      } else {
        setSuggestions(generated);
      }
    } catch (error) {
      alert('Failed to generate task suggestions.');
    } finally {
      setIsLoadingSuggestions(false);
    }
  };

  const handleCheckboxChange = (description: string) => {
    setSelectedTasks(prev =>
      prev.includes(description)
        ? prev.filter(item => item !== description)
        : [...prev, description]
    );
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData();
    selectedTasks.forEach(task => {
      formData.append('descriptions[]', task);
    });
    formData.append('deadline', deadline);


    startTransition(async () => {
      const result = await createMultipleTodosAction({ type: 'initial', message: '' }, formData);
      if (result.type === 'success') {
        alert(result.message);
        if (result.data) {
          onTaskCreated(result.data);
        }
        setSuggestions([]);
        setSelectedTasks([]);
        setCustomerName('');
        setOrderDetails('');
        setDeadline('');
      } else if (result.type === 'error') {
        alert(result.message);
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generate New Tasks</CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent>
          <div className="grid gap-4">
            <div>
              <Label htmlFor="customerName">Customer Name</Label>
              <Input
                id="customerName"
                name="customerName"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g., Anika Sharma"
              />
            </div>
            <div>
              <Label htmlFor="orderDetails">Order Details</Label>
              <Textarea
                id="orderDetails"
                name="orderDetails"
                value={orderDetails}
                onChange={(e) => setOrderDetails(e.target.value)}
                placeholder="e.g., 2 hand-painted ceramic mugs, 1 large terracotta pot"
              />
            </div>
            <div>
                <Label htmlFor="deadline">Deadline</Label>
                <Input
                    id="deadline"
                    name="deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                />
            </div>
            <Button type="button" onClick={handleGenerateSuggestions} disabled={isLoadingSuggestions || isPending}>
              {isLoadingSuggestions ? 'Generating...' : 'Generate Task Suggestions'}
            </Button>

            {suggestions.length > 0 && (
              <div className="flex flex-col gap-2 pt-4">
                <h3 className="font-semibold">Suggested Tasks:</h3>
                {suggestions.map((suggestion, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Checkbox
                      id={`suggestion-${index}`}
                      onCheckedChange={() => handleCheckboxChange(suggestion)}
                      checked={selectedTasks.includes(suggestion)}
                    />
                    <Label htmlFor={`suggestion-${index}`}>{suggestion}</Label>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
        {suggestions.length > 0 && (
          <CardFooter>
            <Button type="submit" disabled={selectedTasks.length === 0 || isPending}>
              {isPending ? 'Adding Tasks...' : 'Add Selected Tasks to To-Do List'}
            </Button>
          </CardFooter>
        )}
      </form>
    </Card>
  );
}
